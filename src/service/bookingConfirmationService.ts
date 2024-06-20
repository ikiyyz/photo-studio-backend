import nodemailer from "nodemailer";
import prisma from "../lib/db";
require("dotenv").config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
});

export async function sendBookingConfirmationEmail(
  email: string,
  bookingId: string
) {
  try {
    const existingConfirmation = await prisma.bookingConfirmation.findUnique({
      where: { bookingId },
    });

    if (existingConfirmation) {
      return {
        status: "already_sent",
        bookingConfirmation: existingConfirmation,
        emailSent: false,
        message: "Booking confirmation already sent for this booking",
      };
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const info = await transporter.sendMail({
      from: `"Foto Studio" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Konfirmasi Booking Foto Studio",
      html: `
        <p>Halo, Sahabat Foto Studio!</p>
        <p>Terima kasih telah memilih Foto Studio untuk mengabadikan momen istimewa Anda. Booking Anda telah berhasil kami terima!</p>
        <p>Booking ID: <strong>${bookingId}</strong></p>
        <p>Pastikan untuk mempersiapkan diri dan membawa senyum terbaik Anda. Jika Anda memiliki pertanyaan atau membutuhkan informasi lebih lanjut, jangan ragu untuk menghubungi kami.</p>
        <p>Salam Hangat,<br/>Tim Foto Studio</p>
      `,
    });

    console.log("Email konfirmasi booking terkirim: ", info.messageId);

    await prisma.bookingConfirmation.create({
      data: {
        booking: { connect: { id: bookingId } },
        sentAt: new Date(),
      },
    });

    return {
      status: "created",
      bookingConfirmation: booking.id,
      emailSent: true,
      emailInfo: info,
    };
  } catch (error) {
    console.error("Error sending booking confirmation email:", error);

    throw new Error("Error sending booking confirmation email");
  }
}
