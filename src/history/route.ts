import express, { Request, Response } from "express";
import { createHistory, getHistoryByUserId } from "./service";

const router = express.Router();

router.get("/history/user/:userId", async (req: Request, res: Response) => {
  const { userId } = req.params;

  try {
    const histories = await getHistoryByUserId(userId);
    if (histories.length === 0) {
      return res
        .status(404)
        .json({ message: "Riwayat tidak ditemukan untuk pengguna ini" });
    }
    res.status(200).json(histories);
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil riwayat booking" });
  }
});

router.post("/history", async (req: Request, res: Response) => {
  const { userId, bookingId, action, description } = req.body;

  try {
    const newHistory = await createHistory({
      userId,
      bookingId,
      action,
      description,
    });
    res.status(201).json(newHistory);
  } catch (error) {
    res.status(500).json({ message: "Gagal membuat riwayat", error });
  }
});

export default router;
