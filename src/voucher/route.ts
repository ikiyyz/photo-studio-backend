import express, { Request, Response } from "express";
import dotenv from "dotenv";
import {
  createVoucher,
  getVoucherByCode,
  applyVoucherToBooking,
} from "../voucher/service";

dotenv.config();

const router = express.Router();

router.post("/vouchers", async (req: Request, res: Response) => {
  const { code, discount, expirationDate } = req.body;

  if (!code || !discount || !expirationDate) {
    return res.status(400).json({ error: "Semua field harus diisi" });
  }

  try {
    const voucher = await createVoucher(
      code,
      discount,
      new Date(expirationDate)
    );
    res.status(201).json(voucher);
  } catch (error) {
    console.error("Error creating voucher:", error);
    res.status(500).json({ error: "Error creating voucher" });
  }
});

router.get("/vouchers/:code", async (req: Request, res: Response) => {
  const { code } = req.params;

  try {
    const voucher = await getVoucherByCode(code);
    if (!voucher) {
      return res.status(404).json({ error: "Voucher tidak ditemukan" });
    }
    res.json(voucher);
  } catch (error) {
    console.error("Error fetching voucher:", error);
    res.status(500).json({ error: "Error fetching voucher" });
  }
});

// Endpoint mengaplikasikan voucher ke booking
router.post("/vouchers/apply", async (req: Request, res: Response) => {
  const { bookingId, voucherCode } = req.body;

  if (!bookingId || !voucherCode) {
    return res
      .status(400)
      .json({ error: "Booking ID dan Voucher Code harus diisi" });
  }

  try {
    const voucher = await getVoucherByCode(voucherCode);
    if (!voucher) {
      return res
        .status(404)
        .json({ error: "Voucher tidak ditemukan atau tidak valid" });
    }

    await applyVoucherToBooking(bookingId, voucher.id);
    res.status(200).json({ message: "Voucher berhasil diaplikasikan" });
  } catch (error) {
    console.error("Error applying voucher:", error);
    res.status(500).json({ error: "Error applying voucher" });
  }
});

export default router;
