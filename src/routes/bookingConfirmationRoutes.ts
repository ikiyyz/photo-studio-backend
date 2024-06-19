import express, { Request, Response } from "express";
import { sendBookingConfirmationEmail } from "../service/bookingConfirmationService";
import prisma from "../lib/db";

const router = express.Router();

router.post("/booking-confirmations", async (req: Request, res: Response) => {
  const { bookingId } = req.body;

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });

    if (!booking) {
      return res.status(404).json({ error: "Booking not found" });
    }

    const userEmail = booking.user.email;

    await sendBookingConfirmationEmail(userEmail, bookingId);

    return res
      .status(200)

      .json({ message: "Booking confirmation sent successfully" });
  } catch (error) {
    console.error("Error sending booking confirmation:", error);
    return res
      .status(500)

      .json({ error: "Failed to send booking confirmation" });
  }
});

export default router;
