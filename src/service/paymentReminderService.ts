import nodemailer from "nodemailer";
import prisma from "../lib/db";
import cron from "node-cron";
require("dotenv").config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST!,
  port: Number(process.env.SMTP_PORT!),
  secure: false,
  auth: {
    user: process.env.MAILTRAP_USER!,
    pass: process.env.MAILTRAP_PASS!,
  },
});

async function createPaymentReminder(bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: {
          include: {
            studio: true,
          },
        },
        user: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const existingReminder = await prisma.paymentReminder.findUnique({
      where: { bookingId },
    });

    if (existingReminder) {
      return {
        status: "already_exists",
        paymentReminder: existingReminder,
      };
    }

    if (booking.paymentStatus === "PENDING") {
      const emailInfo = await transporter.sendMail({
        from: `"Foto Studio" <${process.env.EMAIL_USER!}>`,
        to: booking.user.email!,
        subject: "Pengingat Pembayaran Foto Studio",
        html: `
          <p>Halo, ${booking.user.name}!</p>
          <p>Ini adalah pengingat untuk pembayaran sesi foto Anda yang dijadwalkan pada ${booking.date.toLocaleDateString()}.</p>
          <p>Berikut adalah detail booking Anda:</p>
          <ul>
            <li><strong>Tanggal:</strong> ${booking.date.toLocaleDateString()}</li>
            <li><strong>Jam:</strong> ${booking.date.toLocaleTimeString()}</li>
            <li><strong>Studio:</strong> ${booking.schedule.studio.name}</li>
            <li><strong>Harga:</strong> Rp ${
              booking.schedule.studio.pricePerSession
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

      return {
        status: "created",
        paymentReminder: paymentReminder,
        emailSent: true,
        emailInfo: emailInfo,
      };
    } else {
      return {
        status: "payment_completed",
        emailSent: false,
      };
    }
  } catch (error) {
    console.error("Error creating payment reminder:", error);

    throw new Error("Error creating payment reminder");
  }
}

// pengecekan setiap hari pada pukul 01:00
cron.schedule("0 1 * * *", async () => {
  try {
    const bookings = await prisma.booking.findMany({
      where: {
        paymentStatus: "PENDING",
        createdAt: {
          lt: new Date(Date.now() - 24 * 60 * 60 * 1000 * 1),
        },
      },
    });

    for (const booking of bookings) {
      await createPaymentReminder(booking.id);
    }
  } catch (error) {
    console.error("Error scheduling payment reminders:", error);
  }
});

export { createPaymentReminder };
