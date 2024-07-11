import express, { Request, Response } from "express";
import { sendPaymentReminderEmail } from "../service/paymentReminderService";

const router = express.Router();

router.post("/payment-reminders", async (req: Request, res: Response) => {
  const { bookingId } = req.body;

  if (!bookingId) {
    return res.status(400).json({ error: "Booking ID is required" });
  }

  try {
    const result = await sendPaymentReminderEmail(bookingId);

    if (result.status === "payment_proof_uploaded") {
      return res.status(200).json({
        message: "Payment proof uploaded, booking confirmation email sent",
        emailSent: result.emailSent,
      });
    }

    if (result.status === "already_sent") {
      return res.status(200).json({
        message: "Payment reminder already sent for this booking",
        paymentReminder: result.paymentReminder,
        emailSent: result.emailSent,
        emailInfo: result.emailInfo,
      });
    }

    res.status(201).json({
      message: "Payment reminder created and email sent successfully",
      paymentReminder: result.paymentReminder,
      emailSent: result.emailSent,
      emailInfo: result.emailInfo,
    });
  } catch (error) {
    console.error("Error sending payment reminder:", error);
    res.status(500).json({ error: "Failed to send payment reminder" });
  }
});

export default router;
