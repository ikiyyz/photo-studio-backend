import prisma from "../lib/db";

enum PaymentStatus {
  PENDING = "PENDING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

enum PaymentMethod {
  TRANSFER_BANK = "TRANSFER_BANK",
}

export async function createBooking(data: {
  scheduleId: string;
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  numberOfPeople: number;
  paymentMethod: PaymentMethod;
  transferCode: string;
}) {
  try {
    const {
      scheduleId,
      userId,
      name,
      email,
      phoneNumber,
      numberOfPeople,
      paymentMethod,
      transferCode,
    } = data;

    const booking = await prisma.booking.create({
      data: {
        scheduleId,
        userId,
        name,
        email,
        phoneNumber,
        numberOfPeople,
        paymentMethod,
        paymentStatus: PaymentStatus.PENDING,
        transferCode,
      },
    });

    return booking;
  } catch (error) {
    console.error("Error creating booking:", error);

    throw new Error("Error creating booking");
  }
}

export async function getBookingById(id: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    return booking;
  } catch (error) {
    console.error("Error fetching booking:", error);

    throw new Error("Error fetching booking");
  }
}

export async function updateBookingPayment(id: string) {
  try {
    const booking = await prisma.booking.update({
      where: { id },
      data: {
        paymentStatus: PaymentStatus.COMPLETED,
      },
    });

    return booking;
  } catch (error) {
    console.error("Error updating booking payment status:", error);

    throw new Error("Error updating booking payment status");
  }
}
