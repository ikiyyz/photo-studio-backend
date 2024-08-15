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

    const user = await prisma.user.findUnique({
      where: { email: data.email },
    });

    if (!user) {
      throw new Error("Email tidak valid");
    }

    if (user.name !== data.name) {
      throw new Error("Nama tidak sesuai dengan email");
    }

    if (!isValidPhoneNumber(data.phoneNumber)) {
      throw new Error("Nomor telepon tidak valid");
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
      },
    });

    // waktu untuk memperbarui status ketersediaan jadwal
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
      description: `Payment for booking ${booking.id}`,
      amount: schedule.studio.pricePerSession,
      success_redirect_url: "http://localhost:5173/booking-confirmation",
      failure_redirect_url: "http://localhost:5173/booking-confirmation",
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
    });

    if (paymentStatus === PaymentStatus.completed) {
      if (!booking.email) {
        throw new Error("Email tidak ditemukan untuk booking ini.");
      }

      await sendBookingConfirmationEmail(booking.email, booking.id);

      const schedule = await prisma.schedule.findUnique({
        where: { id: booking.scheduleId },
        include: { studio: { include: { category: true } } },
      });

      if (!schedule) {
        throw new Error("Jadwal tidak ditemukan.");
      }

      const now = new Date();
      const bookingStartTime = new Date(booking.date);

      if (bookingStartTime > now) {
        setTimeout(async () => {
          await prisma.schedule.update({
            where: { id: schedule.id },
            data: { available: false },
          });
          await scheduleDeletion(
            booking.id,
            booking.date,
            schedule.studio.category.slug
          );
        }, bookingStartTime.getTime() - now.getTime());
      } else {
        await prisma.schedule.update({
          where: { id: schedule.id },
          data: { available: false },
        });
        await scheduleDeletion(
          booking.id,
          booking.date,
          schedule.studio.category.slug
        );
      }
    }

    if (paymentStatus === PaymentStatus.failed) {
      const bookingWithSchedule = await prisma.booking.findUnique({
        where: { id: external_id },
        include: {
          user: true,
          schedule: { include: { studio: { include: { category: true } } } },
        },
      });

      if (bookingWithSchedule && bookingWithSchedule.schedule) {
        await prisma.schedule.update({
          where: { id: bookingWithSchedule.schedule.id },
          data: { available: true },
        });

        // Kirim email notifikasi jika pembayaran gagal
        if (bookingWithSchedule.email) {
          await sendFailureNotificationEmail(
            bookingWithSchedule.email,
            bookingWithSchedule.id,
            bookingWithSchedule.user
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
    bookingDate.getTime() + deleteAfterMinutes * 60000
  );
  const delay = bookingEndTime.getTime() - now.getTime();

  if (delay > 0) {
    setTimeout(async () => {
      try {
        const booking = await prisma.booking.findUnique({
          where: { id: bookingId },
        });

        if (!booking || booking.paymentStatus === PaymentStatus.pending) {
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
        console.log("Penghapusan booking berhasil.");

        const schedule = await prisma.schedule.findUnique({
          where: { id: booking.scheduleId },
          include: { studio: { include: { category: true } } },
        });

        if (!schedule) {
          console.error("Jadwal tidak ditemukan.");
          return;
        }

        await prisma.schedule.update({
          where: { id: schedule.id },
          data: { available: true },
        });
      } catch (error) {
        console.error("Error deleting booking:", error);
      }
    }, delay);
  }
}

function isValidPhoneNumber(phoneNumber: string): boolean {
  const parsedPhoneNumber = parsePhoneNumberFromString(phoneNumber, "ID");
  return parsedPhoneNumber ? parsedPhoneNumber.isValid() : false;
}
