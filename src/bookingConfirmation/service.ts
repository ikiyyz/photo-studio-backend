import prisma from "../lib/db";
import { sendPaymentReminderEmail } from "../paymentReminder/service";
import { google } from "googleapis";
import dotenv from "dotenv";
import axios from "axios";
const nodemailer = require("nodemailer");

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;
const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY as string;

if (
  !JWT_SECRET ||
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER ||
  !XENDIT_SECRET_KEY
) {
  throw new Error("Environment variables must be defined");
}

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

const emailCache: Set<string> = new Set();

async function getPaymentMethodFromXendit(externalId: string): Promise<string> {
  try {
    const response = await axios.get(
      `https://api.xendit.co/v2/invoices/${externalId}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(XENDIT_SECRET_KEY + ":").toString(
            "base64"
          )}`,
        },
      }
    );
    const paymentData = response.data;
    return paymentData.payment_channel || "Unknown";
  } catch (error) {
    console.error("Error fetching payment method from Xendit:", error);
    return "Unknown";
  }
}

async function sendBookingConfirmationEmail(email: string, bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: { include: { studio: { include: { category: true } } } },
        user: true,
        Voucher: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const existingConfirmation = await prisma.bookingConfirmation.findUnique({
      where: { bookingId },
    });

    if (existingConfirmation || emailCache.has(bookingId)) {
      return {
        status: "already_sent",
        bookingConfirmation: existingConfirmation,
        emailSent: false,
      };
    }

    if (booking.paymentStatus !== "completed") {
      await sendPaymentReminderEmail(bookingId);
      return {
        status: "pending_payment",
        emailSent: false,
      };
    }

    const now = new Date();

    const formattedDate: string = now.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const formattedTime: string = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const { schedule, user } = booking;
    const { studio } = schedule;

    const originalPrice = studio.pricePerSession || 0;
    const discount = booking.discountApplied || 0;
    const finalPrice = discount ? originalPrice - discount : originalPrice;

    let paymentChannel = "Unknown";
    if (booking.externalId) {
      paymentChannel = await getPaymentMethodFromXendit(booking.externalId);
    }

    const accessToken = await oAuth2Client.getAccessToken();
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: EMAIL_USER,
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        refreshToken: REFRESH_TOKEN,
        accessToken: accessToken.token,
      },
    });

    const mailOptions = {
      from: EMAIL_USER,
      to: email,
      subject: "Konfirmasi Booking Photo Studio",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); font-family: Arial, sans-serif;">
          <h1 style="font-size: 28px; font-weight: bold; color: #1f2937; text-align: center; margin-top: 0;">Photo Studio</h1>
          <main style="padding: 20px;">
            <h2 style="color: #1f2937; font-size: 20px; font-weight: 700; margin-bottom: 16px;">Terima Kasih atas Pembayaran Anda</h2>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              Hai, ${
                user.name
              }! Kami telah menerima pembayaran Anda untuk pesanan ini. Foto Studio telah diberitahu dan pesanan Anda akan diproses segera.
            </p>
            <h3 style="color: #1f2937; font-size: 18px; font-weight: 700; margin-bottom: 16px;">Detail Pesanan</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px; color: #4b5563;">
                  <ul style="list-style-type: none; padding: 0; margin: 0;">
                    <li><strong>Tanggal dan jam:</strong> ${formattedDate} ${formattedTime}</li>
                    <li><strong>Studio:</strong> ${
                      studio.name || "Unknown Studio"
                    }</li>
                    <li><strong>Kategori Studio:</strong> ${
                      studio.category.name
                    }</li>
                  </ul>
                </td>
              </tr>
            </table>
            <h3 style="color: #1f2937; font-size: 18px; font-weight: 700; margin-bottom: 16px;">Informasi Pembayaran</h3>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              ${paymentChannel}
            </p>
            <h3 style="color: #1f2937; font-size: 18px; font-weight: 700; margin-bottom: 16px;">Ringkasan Pesanan</h3>
            <table style="width: 100%; border-collapse: collapse; margin-bottom: 20px;">
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px; color: #4b5563;"><strong>ID Referensi:</strong> #${
                  booking.id
                }</td>
              </tr>
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px; color: #4b5563;"><strong>Pembayaran untuk Booking:</strong> ${
                  booking.id
                } * 1</td>
              </tr>
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px; color: #4b5563;"><strong>Subtotal:</strong> IDR ${
                  finalPrice || "Unknown Price"
                }</td>
              </tr>
              <tr style="border-bottom: 1px solid #e5e7eb;">
                <td style="padding: 8px; color: #4b5563;"><strong>Total:</strong> IDR ${
                  finalPrice || "Unknown Price"
                }</td>
              </tr>
            </table>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              Pastikan untuk mempersiapkan diri dan membawa senyum terbaik Anda. Jika Anda memiliki pertanyaan atau membutuhkan informasi lebih lanjut, jangan ragu untuk menghubungi kami.
            </p>
          </main>
          <footer style="background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; text-align: center;">
            <p style="color: #9ca3af; font-size: 14px; margin: 0;">
              &copy; ${new Date().getFullYear()} Foto Studio. All rights reserved.
            </p>
          </footer>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);

    emailCache.add(bookingId);

    const newConfirmation = await prisma.bookingConfirmation.create({
      data: {
        bookingId: booking.id,
        sentAt: new Date(),
      },
    });

    return {
      status: "sent",
      bookingConfirmation: newConfirmation,
      emailSent: true,
    };
  } catch (error) {
    console.error("Error sending booking confirmation email:", error);
    return {
      status: "error",
      emailSent: false,
    };
  }
}

export { sendBookingConfirmationEmail };
