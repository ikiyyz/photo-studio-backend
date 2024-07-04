import express, { Request, Response } from "express";
import upload from "../lib/multerConfig";
import {
  createBooking,
  getBookingById,
  updateBookingPayment,
} from "../service/bookingService";
import { sendBookingConfirmationEmail } from "../service/bookingConfirmationService";

const router = express.Router();

router.post(
  "/bookings",
  upload.single("paymentProof"),
  async (req: Request, res: Response) => {
    const {
      scheduleId,
      name,
      email,
      phoneNumber,
      numberOfPeople,
      date,
      paymentMethod,
    } = req.body;
    const paymentProof = req.file ? req.file.path : undefined;

    if (
      !scheduleId ||
      !name ||
      !email ||
      !phoneNumber ||
      !numberOfPeople ||
      !date ||
      !paymentMethod
    ) {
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

      const booking = await createBooking(token, {
        scheduleId,
        name,
        email,
        phoneNumber,
        numberOfPeople: numPeople,
        date,
        paymentMethod,
        paymentProof,
      });

      await sendBookingConfirmationEmail(email, booking.id);

      res.status(201).json(booking);
    } catch (error) {
      console.error("Error creating booking:", error);
      res.status(500).json({ error: "Error creating booking" });
    }
  }
);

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

router.put("/bookings/:id/payment", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const updatedBooking = await updateBookingPayment(id);
    if (!updatedBooking) {
      return res.status(404).json({ error: "Booking tidak ditemukan" });
    }
    res.json(updatedBooking);
  } catch (error) {
    console.error("Error updating booking payment status:", error);
    res.status(500).json({ error: "Error updating booking payment status" });
  }
});

export default router;
