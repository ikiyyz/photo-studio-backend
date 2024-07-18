import prisma from "../lib/db";
import jwt from "jsonwebtoken";
import { sendBookingConfirmationEmail } from "./bookingConfirmationService";
import { sendPaymentReminderEmail } from "./paymentReminderService";

const JWT_SECRET = process.env.JWT_SECRET as string;

enum PaymentMethod {
  transfer_bank = "transfer_bank",
}

enum PaymentStatus {
  pending = "pending",
  completed = "completed",
  failed = "failed",
}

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
    paymentMethod: PaymentMethod;
    paymentProof?: string;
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

    const paymentStatus = data.paymentProof
      ? PaymentStatus.completed
      : PaymentStatus.pending;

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
        paymentMethod: data.paymentMethod,
        paymentStatus: paymentStatus,
        paymentProof: data.paymentProof,
      },
    });

    const now = new Date();
    const bookingStartTime = new Date(data.date);

    if (bookingStartTime <= now) {
      await prisma.schedule.update({
        where: { id: data.scheduleId },
        data: { available: false },
      });
    } else {
      const timeToBookingStart = bookingStartTime.getTime() - now.getTime();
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

    if (paymentStatus === PaymentStatus.pending) {
      await sendPaymentReminderEmail(booking.id);
      notifyPendingPayment(
        booking.id,
        data.email,
        schedule.studio.category.slug
      );
    } else {
      await sendBookingConfirmationEmail(data.email, booking.id);
      await scheduleDeletion(
        booking.id,
        booking.date,
        schedule.studio.category.slug
      );
    }

    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error creating booking: " + error.message);
    } else {
      throw new Error("Unknown error creating booking");
    }
  }
}

export async function getBookingById(id: string) {
  try {
    return await prisma.booking.findUnique({
      where: { id },
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error fetching booking: " + error.message);
    } else {
      throw new Error("Unknown error fetching booking");
    }
  }
}

export async function updateBookingPayment(id: string) {
  try {
    const booking = await prisma.booking.update({
      where: { id },
      data: { paymentStatus: PaymentStatus.completed },
    });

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

    await scheduleDeletion(
      booking.id,
      booking.date,
      schedule.studio.category.slug
    );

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

export async function uploadPaymentProof(bookingId: string, filePath: string) {
  try {
    const booking = await prisma.booking.update({
      where: { id: bookingId },
      data: {
        paymentProof: filePath,
        paymentStatus: PaymentStatus.completed,
      },
    });

    if (!booking) {
      throw new Error("Booking tidak ditemukan");
    }

    await sendBookingConfirmationEmail(booking.email!, booking.id);
    const schedule = await prisma.schedule.findUnique({
      where: { id: booking.scheduleId },
      include: { studio: { include: { category: true } } },
    });

    if (!schedule) {
      throw new Error("Jadwal tidak ditemukan.");
    }

    await scheduleDeletion(
      booking.id,
      booking.date,
      schedule.studio.category.slug
    );

    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error uploading payment proof: " + error.message);
    } else {
      throw new Error("Unknown error uploading payment proof");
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

        if (!booking) {
          console.error("Booking tidak ditemukan.");
          return;
        }

        await prisma.bookingConfirmation.deleteMany({
          where: { bookingId },
        });

        await prisma.booking.delete({
          where: { id: bookingId },
        });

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

        console.log(
          `Booking ${bookingId} berhasil dihapus dan studio tersedia lagi.`
        );
      } catch (error: unknown) {
        if (error instanceof Error) {
          console.error("Error deleting booking:", error.message);
        } else {
          console.error("Unknown error deleting booking");
        }
      }
    }, delay);
  } else {
    console.error("Waktu penghapusan sudah lewat.");
  }
}

async function notifyPendingPayment(
  bookingId: string,
  email: string,
  studioCategorySlug: string
) {
  let notificationAfterMinutes: number;
  switch (studioCategorySlug) {
    case "small-studio":
      notificationAfterMinutes = 15;
      break;
    case "medium-studio":
      notificationAfterMinutes = 25;
      break;
    case "large-studio":
      notificationAfterMinutes = 45;
      break;
    default:
      throw new Error("Kategori studio tidak valid");
  }

  const now = new Date();
  const notificationTime = new Date(
    now.getTime() + notificationAfterMinutes * 60000
  );

  setTimeout(async () => {
    try {
      await sendPaymentReminderEmail(bookingId);
      console.log(
        `Notifikasi pengingat untuk booking ${bookingId} sudah dikirim.`
      );
    } catch (error: unknown) {
      if (error instanceof Error) {
        console.error("Error sending payment reminder:", error.message);
      } else {
        console.error("Unknown error sending payment reminder");
      }
    }
  }, notificationTime.getTime() - now.getTime());
}

function isValidPhoneNumber(phoneNumber: string): boolean {
  const phoneNumberRegex = /^[0-9]{10,15}$/;
  return phoneNumberRegex.test(phoneNumber);
}
