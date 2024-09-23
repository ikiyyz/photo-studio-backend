import prisma from "../lib/db";
import jwt from "jsonwebtoken";
import axios from "axios";
import cron from "node-cron";
import { sendBookingConfirmationEmail } from "../bookingConfirmation/service";
import { sendReviewRequestEmail } from "../review/service";
import { sendPaymentReminderEmail } from "../paymentReminder/service";
import { sendFailureNotificationEmail } from "../notification/paymentExpired";

const JWT_SECRET = process.env.JWT_SECRET as string;
const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;

if (
  !JWT_SECRET ||
  !XENDIT_SECRET_KEY ||
  !REFRESH_TOKEN ||
  !CLIENT_ID ||
  !CLIENT_SECRET
) {
  throw new Error("Environment variables must be defined");
}

const checkRefreshTokenValidity = async (): Promise<boolean> => {
  try {
    const response = await axios.post(
      "https://oauth2.googleapis.com/token",
      new URLSearchParams({
        client_id: process.env.CLIENT_ID as string,
        client_secret: process.env.CLIENT_SECRET as string,
        refresh_token: REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    return response.status === 200;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Refresh token check failed:",
        error.response?.data || error.message
      );
    } else {
      console.error("Refresh token check failed:", error);
    }
    return false;
  }
};

enum PaymentStatus {
  pending = "pending",
  completed = "completed",
  failed = "failed",
}

const createInvoice = async (data: {
  external_id: string;
  description: string;
  amount: number;
  success_redirect_url: string;
  failure_redirect_url: string;
  user: {
    name: string;
    phoneNumber: string;
    email: string;
  };
}) => {
  try {
    const response = await axios.post(
      "https://api.xendit.co/v2/invoices",
      {
        external_id: data.external_id,
        amount: data.amount,
        currency: "IDR",
        success_redirect_url: data.success_redirect_url,
        failure_redirect_url: data.failure_redirect_url,
        customer: {
          given_names: data.user.name,
          email: data.user.email,
          mobile_number: data.user.phoneNumber,
        },
        customer_notification_preference: {
          invoice_paid: [],
        },
        items: [
          {
            name: data.description,
            price: data.amount,
            quantity: 1,
          },
        ],
      },
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${XENDIT_SECRET_KEY}:`).toString(
            "base64"
          )}`,
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error creating Xendit invoice:",
        error.response ? error.response.data : error.message
      );
    } else if (error instanceof Error) {
      console.error("Error creating Xendit invoice:", error.message);
    } else {
      console.error("Unknown error creating Xendit invoice");
    }
    throw new Error("Error creating Xendit invoice");
  }
};

function scheduleCronJob(date: Date, job: () => Promise<void>): void;

function scheduleCronJob(date: Date, job: () => Promise<void>) {
  const now = new Date();
  if (date <= now) {
    console.warn(
      "Tanggal yang dijadwalkan sudah lewat. Job tidak dijadwalkan."
    );
    return;
  }

  const cronExpression = `${date.getMinutes()} ${date.getHours()} ${date.getDate()} ${
    date.getMonth() + 1
  } *`;

  cron.schedule(cronExpression, async () => {
    try {
      await job();
    } catch (error) {
      console.error("Error executing scheduled job:", error);
    }
  });
}
export async function createBooking(
  token: string,
  data: {
    scheduleId: string;
    numberOfPeople: number;
    date: string;
    theme: string;
    voucherId?: string;
    extraPeople?: number;
    printPhoto?: number;
  }
) {
  try {
    const isValid = await checkRefreshTokenValidity();
    if (!isValid) {
      throw new Error(
        "Refresh token telah kadaluarsa. Booking tidak dapat diproses."
      );
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const { userId } = decoded;

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User tidak ditemukan");
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: data.scheduleId },
      include: { studio: { include: { category: true } } },
    });

    if (!schedule || !schedule.available) {
      throw new Error("Jadwal tidak tersedia");
    }

    const openingHour = 10;
    const closingHour = 23;

    const bookingDate = new Date(data.date);
    const bookingHour = bookingDate.getHours();

    if (bookingHour < openingHour || bookingHour >= closingHour) {
      throw new Error("Waktu booking tidak sesuai dengan jam buka studio");
    }

    const studioCategory = schedule.studio.category.name.toLowerCase();
    let minPeople: number;
    let maxPeople: number;

    switch (studioCategory) {
      case "small studio":
        minPeople = 1;
        maxPeople = 3;
        break;
      case "medium studio":
        minPeople = 6;
        maxPeople = 8;
        break;
      case "large studio":
        minPeople = 10;
        maxPeople = 15;
        break;
      default:
        throw new Error("Kategori studio tidak valid");
    }

    if (data.numberOfPeople < minPeople) {
      throw new Error(
        `Jumlah orang tidak boleh kurang dari ${minPeople} untuk kategori ${schedule.studio.category.name}`
      );
    }

    if (data.numberOfPeople > maxPeople) {
      throw new Error(
        `Jumlah orang tidak boleh lebih dari ${maxPeople} untuk kategori ${schedule.studio.category.name}`
      );
    }

    let amount = schedule.studio.pricePerSession;
    let discountApplied: number | null = null;
    let finalPrice = amount;

    if (data.voucherId) {
      const voucher = await prisma.voucher.findUnique({
        where: { id: data.voucherId },
      });

      if (voucher && voucher.expirationDate > new Date()) {
        discountApplied = (amount * voucher.discount) / 100;
        finalPrice = amount - discountApplied;
      } else {
        throw new Error("Voucher tidak valid atau sudah kadaluarsa");
      }
    }

    if (data.extraPeople && schedule.studio.extraPersonCharge) {
      finalPrice += data.extraPeople * (schedule.studio.extraPersonCharge || 0);
    }

    if (data.printPhoto && schedule.studio.printCost) {
      finalPrice += data.printPhoto * (schedule.studio.printCost || 0);
    }

    const booking = await prisma.booking.create({
      data: {
        scheduleId: data.scheduleId,
        userId: userId,
        numberOfPeople: data.numberOfPeople,
        date: new Date(data.date),
        theme: data.theme,
        paymentStatus: PaymentStatus.pending,
        extraPeople: data.extraPeople,
        printPhoto: data.printPhoto,
        voucherId: data.voucherId,
        discountApplied: discountApplied,
        finalPrice,
      },
    });

    const now = new Date();
    const bookingStartTime = new Date(data.date);
    const timeToBookingStart = bookingStartTime.getTime() - now.getTime();

    if (timeToBookingStart <= 0) {
      await prisma.schedule.update({
        where: { id: data.scheduleId },
        data: { available: false },
      });
    } else {
      scheduleCronJob(bookingStartTime, async () => {
        const updatedBooking = await prisma.booking.findUnique({
          where: { id: booking.id },
        });

        if (
          updatedBooking &&
          updatedBooking.paymentStatus === PaymentStatus.pending
        ) {
          await prisma.schedule.update({
            where: { id: data.scheduleId },
            data: { available: false },
          });
        }
      });
    }

    function formatCurrency(amount: number): string {
      return amount.toLocaleString("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
      });
    }

    let description = `Pembayaran: ${schedule.studio.name} - ${schedule.studio.category.name}`;

    if (data.extraPeople) {
      const extraPeopleCharge = schedule.studio.extraPersonCharge ?? 0;
      const totalExtraPersonCharge = data.extraPeople * extraPeopleCharge;
      description += ` | Tambahan ${data.extraPeople} Orang x ${formatCurrency(
        extraPeopleCharge
      )} = ${formatCurrency(totalExtraPersonCharge)}`;
    }

    if (data.printPhoto) {
      const printPhotoCharge = schedule.studio.printCost ?? 0;
      description += `
          | Tambahan Cetak Foto: ${booking.printPhoto} paket (${
        schedule.studio.inclusions
      }) x ${formatCurrency(printPhotoCharge)} = ${formatCurrency(
        data.printPhoto * printPhotoCharge
      )}
        `;
    }

    if (data.voucherId && discountApplied) {
      const voucher = await prisma.voucher.findUnique({
        where: { id: data.voucherId },
      });

      if (voucher) {
        const discountAmount = (amount * voucher.discount) / 100;
        description += ` | Diskon ${voucher.code} (${
          voucher.discount
        }%): ${formatCurrency(discountAmount)}`;
      }
    }

    const invoiceData = await createInvoice({
      external_id: booking.id,
      description,
      amount: finalPrice,
      success_redirect_url: "http://localhost:5173/cart",
      failure_redirect_url: "http://localhost:5173/cart",
      user: {
        name: user.name,
        phoneNumber: user.phoneNumber,
        email: user.email,
      },
    });

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        externalId: invoiceData.id,
        invoiceUrl: invoiceData.invoice_url,
      },
    });

    await sendPaymentReminderEmail(booking.id);

    return { booking, invoiceUrl: invoiceData.invoice_url };
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error creating booking: " + error.message);
    } else {
      throw new Error("Unknown error creating booking");
    }
  }
}

export async function getBookingById(bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });
    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error fetching booking: " + error.message);
    } else {
      throw new Error("Unknown error fetching booking");
    }
  }
}

export async function updateBookingPayment(payload: any) {
  try {
    const { external_id, status } = payload;

    let paymentStatus: PaymentStatus;
    if (status === "PAID") {
      paymentStatus = PaymentStatus.completed;
    } else if (status === "EXPIRED") {
      paymentStatus = PaymentStatus.failed;
    } else {
      paymentStatus = PaymentStatus.pending;
    }

    const booking = await prisma.booking.update({
      where: { id: external_id },
      data: { paymentStatus },
      include: {
        user: true,
        schedule: {
          include: {
            studio: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });

    const userEmail = booking.user?.email;

    if (paymentStatus === PaymentStatus.completed) {
      if (!userEmail) {
        throw new Error("Email tidak ditemukan untuk booking ini.");
      }

      await sendBookingConfirmationEmail(userEmail, booking.id);

      if (!booking.schedule) {
        throw new Error("Jadwal tidak ditemukan.");
      }

      await scheduleDeletion(
        booking.id,
        booking.date,
        booking.schedule.studio.category.slug
      );
    } else if (paymentStatus === PaymentStatus.failed) {
      if (booking.schedule) {
        await prisma.schedule.update({
          where: { id: booking.schedule.id },
          data: { available: true },
        });

        await prisma.booking.update({
          where: { id: booking.id },
          data: { isArchived: true },
        });

        if (userEmail) {
          console.log(`Sending failure notification email to: ${userEmail}`);
          await sendFailureNotificationEmail(
            userEmail,
            booking.id,
            booking.user
          );
        }
      }
    }

    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error(
        "Error updating booking payment status: " + error.message
      );
    } else {
      throw new Error("Unknown error updating booking payment status");
    }
  }
}

async function scheduleDeletion(
  bookingId: string,
  bookingDate: Date,
  studioCategorySlug: string
) {
  let deleteAfterMinutes: number;
  switch (studioCategorySlug) {
    case "small-studio":
      deleteAfterMinutes = 15;
      break;
    case "medium-studio":
      deleteAfterMinutes = 25;
      break;
    case "large-studio":
      deleteAfterMinutes = 45;
      break;
    default:
      console.error("Invalid studio category slug");
      return;
  }

  const bookingEndTime = new Date(
    bookingDate.getTime() + deleteAfterMinutes * 60000
  );

  scheduleCronJob(bookingEndTime, async () => {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        include: { user: true },
      });

      if (!booking || booking.paymentStatus !== PaymentStatus.completed) {
        console.warn("Booking not found or not completed.");
        return;
      }

      const userEmail = booking.user?.email;
      const userName = booking.user?.name;

      if (userEmail) {
        await sendReviewRequestEmail(userEmail, bookingId, {
          name: userName || "Pengguna",
        });
        console.log("Review request sent.");

        await prisma.booking.update({
          where: { id: bookingId },
          data: { isArchived: true },
        });
        console.log("Booking archived.");

        if (booking.scheduleId) {
          await prisma.schedule.update({
            where: { id: booking.scheduleId },
            data: { available: true },
          });
        }
      }
    } catch (error) {
      console.error("Error processing booking:", error);
    }
  });
}
