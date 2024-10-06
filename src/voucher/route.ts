import express, { Request, Response } from "express";
import {
  getAllVouchers,
  createVoucher,
  applyVoucherToBooking,
} from "../voucher/service";

const router = express.Router();

router.get("/vouchers", async (req: Request, res: Response) => {
  try {
    const vouchers = await getAllVouchers();
    res.status(200).json(vouchers);
  } catch (error) {
    console.error("Error fetching vouchers:", error);
    res.status(500).json({ error: "Error fetching vouchers" });
  }
});

router.post("/vouchers", async (req: Request, res: Response) => {
  const {
    code,
    discountType,
    discountValue,
    expirationDate,
    minimumPurchaseAmount,
    maxUsage,
    categoryId,
  } = req.body;

  if (
    !code ||
    !discountType ||
    !discountValue ||
    !expirationDate ||
    !minimumPurchaseAmount ||
    !categoryId
  ) {
    return res.status(400).json({ error: "Semua field harus diisi" });
  }

  if (discountValue < 0 || minimumPurchaseAmount < 0) {
    return res
      .status(400)
      .json({ error: "Discount dan minimum purchase harus bernilai positif" });
  }

  try {
    const voucher = await createVoucher(
      code,
      discountType,
      discountValue,
      new Date(expirationDate),
      minimumPurchaseAmount,
      maxUsage || null,
      categoryId
    );

    res.status(201).json(voucher);
  } catch (error) {
    console.error("Error creating voucher:", error);

    res.status(500).json({ error: "Error creating voucher" });
  }
});

router.post("/vouchers/apply", async (req: Request, res: Response) => {
  const { bookingId, voucherCode } = req.body;

  if (!bookingId || !voucherCode) {
    return res
      .status(400)
      .json({ error: "Booking ID dan Voucher Code harus diisi" });
  }

  try {
    const result = await applyVoucherToBooking(bookingId, voucherCode);
    res.status(200).json(result);
  } catch (error) {
    console.error("Error applying voucher:", error);

    res.status(500).json({ error: "Error applying voucher" });
  }
});

export default router;
