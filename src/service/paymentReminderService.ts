import nodemailer from "nodemailer";
import prisma from "../lib/db";
import dotenv from "dotenv";
import { sendBookingConfirmationEmail } from "./bookingConfirmationService";

dotenv.config();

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

async function sendPaymentReminderEmail(bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: {
          include: {
            studio: {
              include: {
                category: true,
              },
            },
          },
        },
        user: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    if (booking.paymentProof) {
      await sendBookingConfirmationEmail(booking.user.email, bookingId);
      return {
        status: "payment_proof_uploaded",
        emailSent: false,
      };
    }

    const existingReminder = await prisma.paymentReminder.findUnique({
      where: { bookingId },
    });

    if (existingReminder) {
      return {
        status: "already_sent",
        paymentReminder: existingReminder,
        emailSent: false,
      };
    }

    if (emailCache.has(bookingId)) {
      return {
        status: "already_sent",
        paymentReminder: null,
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
      to: user.email!,
      subject: "Pengingat Pembayaran Foto Studio",
      html: `
        <p>Halo, ${user.name}!</p>
        <p>Ini adalah pengingat untuk pembayaran sesi foto Anda yang dijadwalkan pada ${booking.date.toLocaleString()}.</p>
        <p>Berikut adalah detail booking Anda:</p>
        <ul>
          <li><strong>Tanggal dan Jam:</strong> ${booking.date.toLocaleString()}</li>
          <li><strong>Kategori Studio:</strong> ${studio.category.name}</li>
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
              : `<li><strong>Bukti Pembayaran:</strong> Belum diunggah</li>`
          }
          <li><strong>Email konfirmasi telah dikirim ke:</strong> ${
            user.email
          }</li>
        </ul>
        <p>Jika Anda telah melakukan pembayaran, abaikan email ini.</p>
        <p>Salam Hangat,<br/>Tim Foto Studio</p>
      `,
    });

    const paymentReminder = await prisma.paymentReminder.create({
      data: {
        bookingId,
        sentAt: new Date(),
      },
    });

    emailCache.add(bookingId);

    return {
      paymentReminder: {
        date: booking.date.toISOString(),
        studioCategory: studio.category.name,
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
    console.error("Error sending payment reminder email:", error);
    throw new Error("Error sending payment reminder email");
  }
}

export { sendPaymentReminderEmail };
