import nodemailer from "nodemailer";
import prisma from "../lib/db";
import { createPaymentReminder } from "./paymentReminderService";
require("dotenv").config();

enum PaymentStatus {
  PENDING = "PENDING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
});

const emailCache: Set<string> = new Set();

async function sendBookingConfirmationEmail(email: string, bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: { include: { studio: true } },
        user: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const existingConfirmation = await prisma.bookingConfirmation.findUnique({
      where: { bookingId },
    });

    if (existingConfirmation) {
      return {
        status: "already_sent",
        bookingConfirmation: existingConfirmation,
        emailSent: false,
      };
    }

    if (emailCache.has(bookingId)) {
      return {
        status: "already_sent",
        bookingConfirmation: null,
        emailSent: false,
      };
    }

    const { schedule, user } = booking;
    const { studio } = schedule;

    // URL untuk bukti pembayaran jika ada
    const paymentProofUrl = booking.paymentProof
      ? `${process.env.BASE_URL}/uploads/${booking.paymentProof}`
      : "";

    const emailInfo = await transporter.sendMail({
      from: `"Foto Studio" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Konfirmasi Booking Foto Studio",
      html: `
        <p>Halo, ${user.name}!</p>
        <p>Terima kasih telah memilih Foto Studio untuk sesi foto Anda.</p>
        <p>Berikut adalah detail booking Anda:</p>
        <ul>
          <li><strong>Tanggal Booking:</strong> ${booking.date.toLocaleDateString()}</li>
          <li><strong>Jam Booking:</strong> ${booking.date.toLocaleTimeString()}</li>
          <li><strong>Studio:</strong> ${studio.name}</li>
          <li><strong>Harga:</strong> Rp ${studio.pricePerSession}</li>
        </ul>
        ${
          paymentProofUrl
            ? `<p><strong>Bukti Pembayaran:</strong> <a href="${paymentProofUrl}" target="_blank">Lihat Bukti Pembayaran</a></p>`
            : ""
        }
        <p>Pastikan untuk mempersiapkan diri dan membawa senyum terbaik Anda. Jika Anda memiliki pertanyaan atau membutuhkan informasi lebih lanjut, jangan ragu untuk menghubungi kami.</p>
        <p>Salam Hangat,<br/>Tim Foto Studio</p>
      `,
    });

    await prisma.bookingConfirmation.create({
      data: {
        bookingId,
        sentAt: new Date(),
      },
    });

    emailCache.add(bookingId);

    if (booking.paymentStatus === PaymentStatus.PENDING) {
      await createPaymentReminder(bookingId);
    }

    return {
      status: "created",
      bookingConfirmation: bookingId,
      emailSent: true,
      emailInfo: emailInfo,
    };
  } catch (error) {
    console.error("Error sending booking confirmation email:", error);

    throw new Error("Error sending booking confirmation email");
  }
}

export { sendBookingConfirmationEmail };
