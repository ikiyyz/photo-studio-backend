import express, { Request, Response } from "express";
import prisma from "../lib/db";
import {
  getCurrentBookings,
  createBooking,
  getBookingById,
  updateBookingPayment,
} from "./service";
import dotenv from "dotenv";

dotenv.config();

const router = express.Router();

const WEBHOOK_TOKEN = process.env.WEBHOOK_TOKEN as string;

if (!WEBHOOK_TOKEN) {
  throw new Error("Environment variables must be defined");
}

router.get("/bookings", async (req: Request, res: Response) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        user: true,
        schedule: {
          include: {
            studio: {
              include: {
                category: true,
              },
            },
          },
        },
      },
    });

    if (!bookings.length) {
      return res.status(404).json({ error: "Tidak ada booking ditemukan." });
    }

    res.status(200).json(bookings);
  } catch (error) {
    console.error("Error fetching bookings:", error);
    res.status(500).json({ error: "Error fetching bookings" });
  }
});

router.post("/bookings", async (req: Request, res: Response) => {
  const {
    scheduleId,
    numberOfPeople,
    date,
    theme,
    voucherCode,
    extraPeople,
    printPhoto,
  } = req.body;

  if (!numberOfPeople || !date || !theme) {
    return res.status(400).json({ error: "Semua field harus diisi" });
  }

  const numPeople = parseInt(numberOfPeople, 10);
  if (isNaN(numPeople) || numPeople <= 0) {
    return res.status(400).json({ error: "Jumlah orang harus lebih dari 0" });
  }

  try {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) {
      return res.status(401).json({ error: "Token tidak ditemukan" });
    }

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
      numberOfPeople: numPeople,
      date,
      theme,
      voucherId,
      extraPeople,
      printPhoto,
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

router.get("/bookings/current", async (req: Request, res: Response) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ error: "Token tidak ditemukan" });
  }

  try {
    const currentBookings = await getCurrentBookings(token);

    if (!currentBookings || currentBookings.length === 0) {
      return res.status(404).json({
        error: "Tidak ada booking aktif ditemukan untuk pengguna ini.",
      });
    }

    res.json({
      currentBookings,
    });
  } catch (error) {
    console.error("Error fetching current bookings:", error);
    res.status(500).json({ error: "Error fetching current bookings" });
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
