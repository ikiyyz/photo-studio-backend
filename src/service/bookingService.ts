import prisma from "../lib/db";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET as string;

enum PaymentMethod {
  TRANSFER_BANK = "TRANSFER_BANK",
}

enum PaymentStatus {
  PENDING = "PENDING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

enum StudioCategory {
  BERDUA = "STUDIO_BERDUA",
  BEREMPAT = "STUDIO_BEREMPAT",
  BESAR = "STUDIO_BESAR",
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
    paymentMethod: PaymentMethod;
    transferCode: string;
  }
) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };
    const { userId } = decoded;

    const schedule = await prisma.schedule.findUnique({
      where: { id: data.scheduleId },
      include: { studio: true },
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
        paymentMethod: data.paymentMethod,
        paymentStatus: PaymentStatus.PENDING,
        transferCode: data.transferCode,
      },
    });

    const studioCategory = schedule.studio.category as StudioCategory;

    let deleteAfterMinutes: number;
    switch (studioCategory) {
      case StudioCategory.BERDUA:
        deleteAfterMinutes = 15;
        break;
      case StudioCategory.BEREMPAT:
        deleteAfterMinutes = 25;
        break;
      case StudioCategory.BESAR:
        deleteAfterMinutes = 45;
        break;
      default:
        throw new Error("Kategori studio tidak valid");
    }

    setTimeout(async () => {
      try {
        await prisma.paymentReminder.deleteMany({
          where: { bookingId: booking.id },
        });

        await prisma.bookingConfirmation.deleteMany({
          where: { bookingId: booking.id },
        });

        await prisma.booking.delete({
          where: { id: booking.id },
        });
      } catch (error) {
        if (error instanceof Error) {
          console.error("Error deleting related data:", error.message);
        } else {
          console.error("Unknown error deleting related data:", error);
        }
      }
    }, deleteAfterMinutes * 60 * 1000);

    return booking;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new Error("Token tidak valid");
    } else if (error instanceof Error) {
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
  } catch (error) {
    if (error instanceof Error) {
      throw new Error("Error fetching booking: " + error.message);
    } else {
      throw new Error("Unknown error fetching booking");
    }
  }
}

export async function updateBookingPayment(id: string) {
  try {
    return await prisma.booking.update({
      where: { id },
      data: { paymentStatus: PaymentStatus.COMPLETED },
    });
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(
        "Error updating booking payment status: " + error.message
      );
    } else {
      throw new Error("Unknown error updating booking payment status");
    }
  }
}

function isValidPhoneNumber(phoneNumber: string): boolean {
  return phoneNumber.length >= 10;
}
