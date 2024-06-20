import express, { Request, Response } from "express";
import { sendBookingConfirmationEmail } from "../service/bookingConfirmationService";
import prisma from "../lib/db";

const router = express.Router();

router.post("/booking-confirmations", async (req: Request, res: Response) => {
  const { bookingId } = req.body;

  if (!bookingId) {
    return res.status(400).json({ error: "Booking ID is required" });
  }

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });

    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const userEmail = booking.user.email;

    const result = await sendBookingConfirmationEmail(userEmail, bookingId);

    if (result.status === "already_sent") {
      return res.status(200).json({
        message: "Booking confirmation already sent for this booking",
        bookingConfirmation: result.bookingConfirmation,
        emailSent: result.emailSent,
      });
    }

    res.status(201).json({
      message: "Booking confirmation sent successfully",
      bookingConfirmation: result.bookingConfirmation,
      emailSent: result.emailSent,
      emailInfo: result.emailInfo,
    });
  } catch (error) {
    console.error("Error sending booking confirmation:", error);

    res.status(500).json({ error: "Failed to send booking confirmation" });
  }
});

export default router;
