import prisma from "../lib/db";

enum DiscountType {
  percentage = "percentage",
  flat = "flat",
}

export const getAllVouchers = async () => {
  try {
    const vouchers = await prisma.voucher.findMany();
    return vouchers;
  } catch (error) {
    throw new Error("Error fetching vouchers");
  }
};

export async function createVoucher(
  code: string,
  discountType: DiscountType,
  discountValue: number,
  expirationDate: Date,
  minimumPurchaseAmount: number,
  maxUsage: number | null,
  categoryId?: string
) {
  try {
    const voucher = await prisma.voucher.create({
      data: {
        code,
        discountType,
        discountValue,
        expirationDate,
        minimumPurchaseAmount,
        maxUsage,
        categoryId: categoryId || null,
      },
    });
    return voucher;
  } catch (error) {
    console.error("Error creating voucher:", error);
    throw new Error("Error creating voucher");
  }
}

export async function applyVoucherToBooking(
  bookingId: string,
  voucherCode: string
) {
  try {
    const voucher = await prisma.voucher.findUnique({
      where: { code: voucherCode },
    });

    if (!voucher) {
      throw new Error("Voucher tidak ditemukan");
    }

    if (voucher.expirationDate < new Date()) {
      throw new Error("Voucher sudah kadaluarsa");
    }

    if (voucher.maxUsage && voucher.currentUsage >= voucher.maxUsage) {
      throw new Error("Voucher sudah mencapai batas maksimal penggunaan");
    }

    await prisma.voucher.update({
      where: { id: voucher.id },
      data: {
        currentUsage: { increment: 1 },
      },
    });

    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        voucherId: voucher.id,
      },
    });

    return { message: "Voucher berhasil diaplikasikan" };
  } catch (error) {
    console.error("Error applying voucher:", error);
    throw new Error("Error applying voucher");
  }
}
