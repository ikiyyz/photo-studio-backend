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
      include: {
        user: true,
        schedule: { include: { studio: true } },
      },
    });

    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    if (!booking.user.email) {
      return res.status(400).json({ error: "User email not found" });
    }

    const result = await sendBookingConfirmationEmail(
      booking.user.email,
      bookingId
    );

    if (result.status === "already_sent") {
      return res.status(200).json({
        message: "Booking confirmation already sent for this booking",
        bookingConfirmation: result.bookingConfirmation,
        emailSent: result.emailSent,
        emailInfo: result.emailInfo,
        date: booking.date.toISOString(),
        studioCategory: booking.schedule.studio.category,
        studioName: booking.schedule.studio.name,
        studioPrice: booking.schedule.studio.pricePerSession,
        paymentMethod: booking.paymentMethod,
        paymentProof: booking.paymentProof,
        email: booking.user.email,
      });
    }

    res.status(201).json({
      message: "Booking confirmation sent successfully",
      bookingConfirmation: result.bookingConfirmation,
      emailSent: result.emailSent,
      emailInfo: result.emailInfo,
      date: booking.date.toISOString(),
      studioCategory: booking.schedule.studio.category,
      studioName: booking.schedule.studio.name,
      studioPrice: booking.schedule.studio.pricePerSession,
      paymentMethod: booking.paymentMethod,
      paymentProof: booking.paymentProof,
      email: booking.user.email,
    });
  } catch (error) {
    if (error instanceof Error) {
      console.error("Error sending booking confirmation:", error);
      res.status(500).json({ error: "Failed to send booking confirmation" });
    } else {
      console.error("Unknown error sending booking confirmation:", error);
      res.status(500).json({ error: "Unknown error occurred" });
    }
  }
});

export default router;
