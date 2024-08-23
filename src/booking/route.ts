import express, { Request, Response } from "express";
import prisma from "../lib/db";
import { createBooking, getBookingById, updateBookingPayment } from "./service";
import dotenv from "dotenv";

dotenv.config();

const router = express.Router();

const WEBHOOK_TOKEN = process.env.WEBHOOK_TOKEN as string;

if (!WEBHOOK_TOKEN) {
  throw new Error("Environment variables must be defined");
}

router.post("/bookings", async (req: Request, res: Response) => {
  const {
    scheduleId,
    name,
    email,
    phoneNumber,
    numberOfPeople,
    date,
    theme,
    voucherCode,
  } = req.body;

  if (
    !scheduleId ||
    !name ||
    !email ||
    !phoneNumber ||
    !numberOfPeople ||
    !date ||
    !theme
  ) {
    return res.status(400).json({ error: "Semua field harus diisi" });
  }

  const numPeople = parseInt(numberOfPeople, 10);
  if (isNaN(numPeople) || numPeople <= 0) {
    return res.status(400).json({ error: "Jumlah orang harus lebih dari 0" });
  }

  // Validasi pengguna
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    return res.status(400).json({ error: "Email tidak valid" });
  }

  if (user.name !== name) {
    return res.status(400).json({ error: "Nama tidak sesuai dengan email" });
  }

  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ error: "Token tidak ditemukan" });
    }

    // voucher jika ada
    let voucherId: string | undefined;
    if (voucherCode) {
      const voucher = await prisma.voucher.findUnique({
        where: { code: voucherCode },
      });

      if (!voucher) {
        return res.status(400).json({ error: "Voucher tidak valid" });
      }

      if (new Date() > voucher.expirationDate) {
        return res.status(400).json({ error: "Voucher telah kedaluwarsa" });
      }

      voucherId = voucher.id;
    }

    const { booking, invoiceUrl } = await createBooking(token, {
      scheduleId,
      name,
      email,
      phoneNumber,
      numberOfPeople: numPeople,
      date,
      theme,
      voucherId,
    });

    res.status(201).json({
      message: "Booking berhasil dibuat",
      bookingId: booking.id,
      invoiceUrl: invoiceUrl,
      finalPrice: booking.finalPrice,
    });
  } catch (error) {
    console.error("Error creating booking:", error);
    res.status(500).json({ error: "Error creating booking" });
  }
});

router.get("/bookings/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const booking = await getBookingById(id);
    if (!booking) {
      return res.status(404).json({ error: "Booking tidak ditemukan" });
    }
    res.json(booking);
  } catch (error) {
    console.error("Error fetching booking:", error);
    res.status(500).json({ error: "Error fetching booking" });
  }
});

router.post("/webhook/xendit", async (req: Request, res: Response) => {
  const token = req.headers["x-callback-token"] as string;
  const payload = req.body;

  console.log("Received token:", token);
  console.log("Expected token:", WEBHOOK_TOKEN);

  if (token !== WEBHOOK_TOKEN) {
    return res.status(401).json({ error: "Invalid webhook token" });
  }

  const { external_id, status } = payload;

  if (!external_id || !status) {
    return res.status(400).json({ error: "Invalid request payload" });
  }

  try {
    const booking = await getBookingById(external_id);
    if (!booking) {
      return res.status(404).json({ error: "Booking tidak ditemukan" });
    }

    await updateBookingPayment(payload);

    res.status(200).json({ message: "Webhook processed successfully" });
  } catch (error) {
    console.error("Error processing webhook:", error);
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
