import prisma from "../lib/db";
import jwt from "jsonwebtoken";
import { sendBookingConfirmationEmail } from "../bookingConfirmation/service";
import { sendPaymentReminderEmail } from "../paymentReminder/service";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { sendFailureNotificationEmail } from "../notification/failPayment";
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET as string;
const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY as string;

if (!JWT_SECRET || !XENDIT_SECRET_KEY) {
  throw new Error("Environment variables must be defined");
}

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
  customer_name: string;
  customer_phoneNumber: string;
  customer_email: string;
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
          given_names: data.customer_name,
          email: data.customer_email,
          mobile_number: data.customer_phoneNumber,
        },
        customer_notification_preference: {
          invoice_paid: [],
          invoice_expired: ["email"],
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

export async function createBooking(
  token: string,
  data: {
    scheduleId: string;
    name: string;
    email: string;
    phoneNumber: string;
    numberOfPeople: number;
    date: string;
    theme: string;
    voucherId?: string;
  }
) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const { userId } = decoded;

    const schedule = await prisma.schedule.findUnique({
      where: { id: data.scheduleId },
      include: { studio: { include: { category: true } } },
    });

    if (!schedule || !schedule.available) {
      throw new Error("Jadwal tidak tersedia");
    }

    const openingHour = 10;
    const closingHour = 19;

    const bookingDate = new Date(data.date);
    const bookingHour = bookingDate.getHours();

    if (bookingHour < openingHour || bookingHour >= closingHour) {
      throw new Error("Waktu booking tidak sesuai dengan jam buka studio");
    }

    if (!isValidPhoneNumber(data.phoneNumber)) {
      throw new Error("Nomor telepon tidak valid");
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
        finalPrice = amount - discountApplied; // Hitung harga setelah diskon
      } else {
        throw new Error("Voucher tidak valid atau sudah kadaluarsa");
      }
    }

    const booking = await prisma.booking.create({
      data: {
        scheduleId: data.scheduleId,
        userId: userId,
        name: data.name,
        email: data.email,
        phoneNumber: data.phoneNumber,
        numberOfPeople: data.numberOfPeople,
        date: new Date(data.date),
        theme: data.theme,
        paymentStatus: PaymentStatus.pending,
        voucherId: data.voucherId,
        discountApplied: discountApplied, // diskon yang diterapkan
        finalPrice, // harga akhir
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
      setTimeout(async () => {
        try {
          await prisma.schedule.update({
            where: { id: data.scheduleId },
            data: { available: false },
          });
        } catch (error) {
          console.error("Error updating schedule availability:", error);
        }
      }, timeToBookingStart);
    }

    const invoiceData = await createInvoice({
      external_id: booking.id,
      description: `Payment for booking - ${schedule.studio.name} (${schedule.studio.category.name})`,
      amount: finalPrice,
      success_redirect_url: "http://localhost:5173/cart",
      failure_redirect_url: "http://localhost:5173/cart",
      customer_name: booking.name,
      customer_phoneNumber: booking.phoneNumber,
      customer_email: booking.email,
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

function isValidPhoneNumber(phoneNumber: string): boolean {
  const parsedPhoneNumber = parsePhoneNumberFromString(phoneNumber, "ID");

  if (!parsedPhoneNumber || !parsedPhoneNumber.isValid()) {
    return false;
  }

  const digitCount: { [digit: string]: number } = {};
  for (let i = 0; i < phoneNumber.length; i++) {
    const digit = phoneNumber[i];
    if (digit >= "0" && digit <= "9") {
      digitCount[digit] = (digitCount[digit] || 0) + 1;
      if (digitCount[digit] >= 7) {
        return false;
      }
    }
  }

  // nomor telepon valid (antara 9 dan 13 digit)
  const { nationalNumber } = parsedPhoneNumber;

  return nationalNumber.length >= 9 && nationalNumber.length <= 13;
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

    if (paymentStatus === PaymentStatus.completed) {
      if (!booking.email) {
        throw new Error("Email tidak ditemukan untuk booking ini.");
      }

      await sendBookingConfirmationEmail(booking.email, booking.id);

      if (!booking.schedule) {
        throw new Error("Jadwal tidak ditemukan.");
      }

      await scheduleDeletion(
        booking.id,
        booking.date,
        booking.schedule.studio.category.slug
      );
    } else if (paymentStatus === PaymentStatus.failed) {
      // status pembayaran gagal
      if (booking.schedule) {
        await prisma.schedule.update({
          where: { id: booking.schedule.id },
          data: { available: true },
        });

        if (booking.email) {
          await sendFailureNotificationEmail(
            booking.email,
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
      throw new Error("Kategori studio tidak valid");
  }

  const now = new Date();
  const bookingEndTime = new Date(
    Math.max(now.getTime(), bookingDate.getTime()) + deleteAfterMinutes * 60000
  );
  const delay = bookingEndTime.getTime() - now.getTime();

  setTimeout(async () => {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
      });

      if (!booking || booking.paymentStatus !== PaymentStatus.completed) {
        return;
      }

      await prisma.bookingConfirmation.deleteMany({
        where: { bookingId },
      });

      await prisma.paymentReminder.deleteMany({
        where: { bookingId },
      });

      await prisma.booking.delete({
        where: { id: bookingId },
      });
      console.log(`Penghapusan booking ${bookingId} berhasil.`);

      if (booking.scheduleId) {
        await prisma.schedule.update({
          where: { id: booking.scheduleId },
          data: { available: true },
        });
      }
    } catch (error) {
      console.error("Error deleting booking:", error);
    }
  }, delay);
}
