import { google } from "googleapis";
import dotenv from "dotenv";
const nodemailer = require("nodemailer");

dotenv.config();

const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;

if (
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER
) {
  throw new Error("Environment variables must be defined");
}

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

interface User {
  name: string;
}

async function sendFailureNotificationEmail(
  email: string,
  bookingId: string,
  user: User
) {
  try {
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
      subject: "Pembayaran Gagal untuk Booking Anda",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); font-family: Arial, sans-serif;">
          <header style="background-color: #1f2937; padding: 20px; border-radius: 8px 8px 0 0; color: #ffffff; text-align: center;">
            <h1 style="font-size: 24px; font-weight: 700; margin: 0;">Foto Studio</h1>
          </header>
          <main style="padding: 20px;">
            <h2 style="color: #1f2937; font-size: 20px; font-weight: 700; margin-bottom: 16px;">Pembayaran Gagal</h2>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              Hai, ${user.name}!<br>
              Kami ingin memberi tahu Anda bahwa pembayaran untuk booking Anda dengan ID #${bookingId} telah gagal. Mohon periksa kembali metode pembayaran Anda atau hubungi tim kami jika Anda memerlukan bantuan lebih lanjut.
            </p>
            <h3 style="color: #1f2937; font-size: 18px; font-weight: 700; margin-bottom: 16px;">Informasi Booking</h3>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              ID Booking: #${bookingId}<br>
              Status: Gagal<br>
            </p>
            <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
              Jika Anda memerlukan bantuan lebih lanjut, silakan hubungi kami di email ini atau kunjungi situs web kami untuk dukungan pelanggan.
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

    return {
      status: "sent",
      emailSent: true,
    };
  } catch (error) {
    console.error("Error sending failure notification email:", error);
    return {
      status: "error",
      emailSent: false,
    };
  }
}

export { sendFailureNotificationEmail };
