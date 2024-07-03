import express, { Request, Response } from "express";
import { createPaymentReminder } from "../service/paymentReminderService";

const router = express.Router();

router.post("/payment-reminders", async (req: Request, res: Response) => {
  const { bookingId } = req.body;

  if (!bookingId) {
    return res.status(400).json({ error: "Booking ID is required" });
  }

  try {
    const result = await createPaymentReminder(bookingId);

    if (result.status === "already_exists") {
      return res.status(200).json({
        message: "Payment reminder already exists",
        paymentReminder: result.paymentReminder,
        emailSent: result.emailSent,
      });
    }

    if (result.status === "payment_completed") {
      return res.status(200).json({
        message: "Payment has already been completed",
        emailSent: result.emailSent,
      });
    }

    res.status(201).json({
      message: "Payment reminder created and email sent successfully",
      paymentReminder: result.paymentReminder,
      emailSent: result.emailSent,
      emailInfo: result.emailInfo,
    });
  } catch (error) {
    console.error("Error creating payment reminder:", error);

    res.status(500).json({ error: "Failed to create payment reminder" });
  }
});

export default router;
