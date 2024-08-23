import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables");
}

export async function createVoucher(
  code: string,
  discount: number,
  expirationDate: Date
) {
  try {
    const voucher = await prisma.voucher.create({
      data: {
        code,
        discount,
        expirationDate,
      },
    });
    return voucher;
  } catch (error) {
    console.error("Error creating voucher:", error);
    throw new Error("Error creating voucher");
  }
}

export async function getVoucherByCode(code: string) {
  try {
    const voucher = await prisma.voucher.findUnique({
      where: { code },
    });
    return voucher;
  } catch (error) {
    console.error("Error fetching voucher:", error);
    throw new Error("Error fetching voucher");
  }
}

// voucher ke booking
export async function applyVoucherToBooking(
  bookingId: string,
  voucherId: string
) {
  try {
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        voucherId,
      },
    });
  } catch (error) {
    console.error("Error applying voucher to booking:", error);
    throw new Error("Error applying voucher to booking");
  }
}
