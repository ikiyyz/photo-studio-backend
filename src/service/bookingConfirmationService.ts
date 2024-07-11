import nodemailer from "nodemailer";
import prisma from "../lib/db";
import { sendPaymentReminderEmail } from "./paymentReminderService";
import dotenv from "dotenv";

dotenv.config();

enum PaymentStatus {
  PENDING = "PENDING",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
}

const transporter = nodemailer.createTransport({
  host: process.env.MAILOSAURO_HOST,
  port: Number(process.env.MAILOSAURO_PORT),
  secure: false,
  auth: {
    user: process.env.MAILOSAURO_USER,
    pass: process.env.MAILOSAURO_PASS,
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

    if (
      booking.paymentStatus === PaymentStatus.PENDING ||
      !booking.paymentProof
    ) {
      await sendPaymentReminderEmail(bookingId);
      return {
        status: "pending_payment",
        emailSent: false,
      };
    }

    const { schedule, user } = booking;
    const { studio } = schedule;

    const paymentProofUrl = booking.paymentProof
      ? `http://localhost:3001/uploads/${booking.paymentProof}`
      : "";

    const emailInfo = await transporter.sendMail({
      from: `"Foto Studio" <${process.env.MAILOSAURO_USER}>`,
      to: email,
      subject: "Konfirmasi Booking Foto Studio",
      html: `
        <p>Halo, ${user.name}!</p>
        <p>Terima kasih telah memilih Foto Studio untuk sesi foto Anda.</p>
        <p>Berikut adalah detail booking Anda:</p>
        <ul>
          <li><strong>Tanggal Booking:</strong> ${booking.date.toLocaleDateString()}</li>
          <li><strong>Jam Booking:</strong> ${booking.date.toLocaleTimeString()}</li>
          <li><strong>Kategori Studio:</strong> ${
            booking.schedule.studio.category
          }</li>
          <li><strong>Studio:</strong> ${studio.name || "Unknown Studio"}</li>
          <li><strong>Harga:</strong> Rp ${
            studio.pricePerSession || "Unknown Price"
          }</li>
           <li><strong>Metode Pembayaran:</strong> ${
             booking.paymentMethod || "Unknown Payment Method"
           }</li>
          ${
            paymentProofUrl
              ? `<li><strong>Bukti Pembayaran:</strong> <a href="${paymentProofUrl}" target="_blank">Lihat Bukti Pembayaran</a></li>`
              : ""
          }
        </ul>
        <p>Pastikan untuk mempersiapkan diri dan membawa senyum terbaik Anda. Jika Anda memiliki pertanyaan atau membutuhkan informasi lebih lanjut, jangan ragu untuk menghubungi kami.</p>
        <p>Salam Hangat,<br/>Tim Foto Studio</p>
      `,
    });

    const bookingConfirmation = await prisma.bookingConfirmation.create({
      data: {
        bookingId,
        sentAt: new Date(),
      },
    });

    emailCache.add(bookingId);

    return {
      bookingConfirmation: {
        date: booking.date.toISOString(),
        studioCategory: booking.schedule.studio.category,
        studioName: studio.name,
        studioPrice: studio.pricePerSession,
        paymentMethod: booking.paymentMethod,
        paymentProof: paymentProofUrl,
        email: user.email,
      },
      emailSent: true,
      emailInfo: emailInfo,
    };
  } catch (error) {
    console.error("Error sending booking confirmation email:", error);
    throw new Error("Error sending booking confirmation email");
  }
}

export { sendBookingConfirmationEmail };
