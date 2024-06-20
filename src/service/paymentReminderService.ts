import prisma from "../lib/db";
import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
});

export async function createPaymentReminder(bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { user: true },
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
        emailSent: false,
        message: "Payment reminder already exists for this booking",
      };
    }

    const paymentReminder = await prisma.paymentReminder.create({
      data: {
        booking: { connect: { id: bookingId } },
        sentAt: new Date(),
      },
    });

    const emailInfo = await sendPaymentReminderEmail(
      booking.user.email,
      booking.id
    );

    return {
      status: "created",
      paymentReminder: paymentReminder,
      emailSent: true,
      emailInfo: emailInfo,
    };
  } catch (error) {
    console.error("Error creating payment reminder:", error);

    throw new Error("Error creating payment reminder");
  }
}

async function sendPaymentReminderEmail(email: string, bookingId: string) {
  try {
    const info = await transporter.sendMail({
      from: `"Foto Studio" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Pengingat Penting: Segera Selesaikan Pembayaran Booking Anda!",
      html: `
        <p>Halo, Sahabat Foto Studio!</p>
        <p>Kami ingin mengingatkan Anda untuk segera menyelesaikan pembayaran untuk booking sesi foto Anda yang istimewa.</p>
        <p>Booking ID: <strong>${bookingId}</strong></p>
        <p>Jangan lewatkan kesempatan untuk mengabadikan momen berharga Anda. Segera lakukan pembayaran untuk mengamankan jadwal sesi foto Anda!</p>
        <p>Salam Hangat,<br/>Tim Foto Studio</p>
      `,
    });

    console.log("Payment reminder email sent: ", info.messageId);
    return info;
  } catch (error) {
    console.error("Error sending payment reminder email:", error);

    throw new Error("Error sending payment reminder email");
  }
}
