import express, { Request, Response } from "express";
import {
  createBooking,
  getBookingById,
  updateBookingPayment,
} from "../service/bookingService";
import { sendBookingConfirmationEmail } from "../service/bookingConfirmationService";

const router = express.Router();

router.post("/bookings", async (req: Request, res: Response) => {
  try {
    const {
      scheduleId,
      userId,
      name,
      email,
      phoneNumber,
      numberOfPeople,
      paymentMethod,
      transferCode,
    } = req.body;

    const booking = await createBooking({
      scheduleId,
      userId,
      name,
      email,
      phoneNumber,
      numberOfPeople,
      paymentMethod,
      transferCode,
    });

    await sendBookingConfirmationEmail(email, booking.id);

    res.status(201).json({
      id: booking.id,
      scheduleId: booking.scheduleId,
      userId: booking.userId,
      name: booking.name,
      email: booking.email,
      phoneNumber: booking.phoneNumber,
      numberOfPeople: booking.numberOfPeople,
      paymentMethod: booking.paymentMethod,
      paymentStatus: booking.paymentStatus,
      transferCode: booking.transferCode,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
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
    res.json({
      id: booking.id,
      scheduleId: booking.scheduleId,
      userId: booking.userId,
      name: booking.name,
      email: booking.email,
      phoneNumber: booking.phoneNumber,
      numberOfPeople: booking.numberOfPeople,
      paymentMethod: booking.paymentMethod,
      paymentStatus: booking.paymentStatus,
      transferCode: booking.transferCode,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
    });
  } catch (error) {
    console.error("Error fetching booking:", error);

    res.status(500).json({ error: "Error fetching booking" });
  }
});

router.put("/bookings/:id/payment", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const updatedBooking = await updateBookingPayment(id);
    res.json({
      id: updatedBooking.id,
      scheduleId: updatedBooking.scheduleId,
      userId: updatedBooking.userId,
      name: updatedBooking.name,
      email: updatedBooking.email,
      phoneNumber: updatedBooking.phoneNumber,
      numberOfPeople: updatedBooking.numberOfPeople,
      paymentMethod: updatedBooking.paymentMethod,
      paymentStatus: updatedBooking.paymentStatus,
      transferCode: updatedBooking.transferCode,
      createdAt: updatedBooking.createdAt,
      updatedAt: updatedBooking.updatedAt,
    });
  } catch (error) {
    console.error("Error updating booking payment:", error);

    res.status(500).json({ error: "Error updating booking payment" });
  }
});

export default router;
