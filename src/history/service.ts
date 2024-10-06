import prisma from "../lib/db";

export interface CreateHistoryInput {
  userId: string;
  bookingId?: string;
  action: string;
  description: string;
}

export const createHistory = async (data: CreateHistoryInput) => {
  if (!data.userId || !data.action || !data.description) {
    throw new Error("userId, action, dan description harus diisi");
  }

  try {
    const newHistory = await prisma.history.create({
      data: {
        userId: data.userId,
        bookingId: data.bookingId || null,
        action: data.action,
        description: data.description,
      },
    });
    return newHistory;
  } catch (error) {
    console.error("Error creating history:", error);
    throw new Error("Gagal membuat riwayat");
  }
};

export const getHistoryByUserId = async (userId: string) => {
  if (!userId) {
    throw new Error("User ID tidak boleh kosong");
  }

  try {
    const histories = await prisma.history.findMany({
      where: { userId },
      include: {
        booking: true,
      },
      orderBy: { createdAt: "desc" },
    });
    return histories;
  } catch (error) {
    throw new Error("Gagal mendapatkan riwayat untuk user ID");
  }
};
