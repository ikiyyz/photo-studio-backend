import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import prisma from "../lib/db";
import { google } from "googleapis";
const nodemailer = require("nodemailer");

const JWT_SECRET = process.env.JWT_SECRET as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;
const FRONTEND_URL = process.env.FRONTEND_URL as string;

if (
  !JWT_SECRET ||
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER ||
  !FRONTEND_URL
) {
  throw new Error("Environment variables must be defined");
}

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

async function sendResetPasswordEmail(email: string) {
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 404,
        message: "Email tidak terdaftar. Periksa kembali alamat email Anda.",
      };
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: "1h",
    });
    const resetLink = `${FRONTEND_URL}/reset-password/${token}`;
    const expirationDate = new Date();
    expirationDate.setMinutes(expirationDate.getMinutes() + 60);
    const formattedExpirationDate = expirationDate.toLocaleString("en-US", {
      timeZone: "Asia/Jakarta",
      hour12: true,
    });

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
      subject: "Permintaan Reset Kata Sandi",
      html: `
          <style>
            @media only screen and (max-width: 600px) {
              .container {
                padding: 15px !important;
              }

              .container h1 {
                font-size: 28px !important;
              }

              .container h2 {
                font-size: 20px !important;
              }

              .container p,
              .container a {
                font-size: 14px !important;
              }
            }

            @media only screen and (max-width: 480px) {
              .container {
                padding: 10px !important;
              }

              .container h1 {
                font-size: 24px !important;
              }

              .container h2 {
                font-size: 18px !important;
              }

              .container p,
              .container a {
                font-size: 12px !important;
              }
            }
          </style>
          <div class="container" style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
            <h1 style="font-size: 28px; font-weight: bold; color: #1f2937; text-align: center; margin-top: 0;">Photo Studio</h1>
            <h2 style="color: #333333; font-size: 24px; font-weight: 600; margin-bottom: 16px; text-align: left;">Permintaan
              pengaturan ulang kata sandi</h2>
            <p style="color: #777777; font-size: 14px; font-weight: 400; margin-bottom: 16px;">
              Hi, ${
                user.name
              }! Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Untuk mengatur ulang kata
              sandi, silakan klik tombol di bawah ini.
            </p>
            <p style="text-align: center; margin-bottom: 20px;">
              <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; font-size: 14px; color: #ffffff; background-color: #4375ff; border-radius: 4px; text-decoration: none; font-weight: 600;">
                Reset Kata Sandi
              </a>
            </p>
            <p style="color: #777777; font-size: 14px; font-weight: 400; margin-bottom: 16px;">
              Tautan ini hanya akan berlaku hingga: ${formattedExpirationDate}. Untuk meminta reset kata sandi baru, <a href="${FRONTEND_URL}/forgot-password" style="color: #3b82f6; text-decoration: none;">klik di sini</a>.
            </p>
            <p style="color: #777777; font-size: 14px; font-weight: 400; margin-bottom: 16px;">
              Jika Anda tidak meminta reset kata sandi ini, harap segera hubungi help@fotostudio.co .
            </p>
            <p style="color: #777777; font-size: 14px; font-weight: 400; margin-bottom: 16px;">
              Terima kasih!
            </p>
            <p style="color: #777777; font-size: 14px; font-weight: 400;">
              Tim Photo Studio
            </p>
            <footer style="background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; text-align: center;">
              <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                &copy; ${new Date().getFullYear()} Photo Studio. All rights reserved.
              </p>
            </footer>
          </div>
       `,
    };

    await transporter.sendMail(mailOptions);
    return {
      status: 200,
      message:
        "Email untuk mengatur ulang kata sandi telah dikirim. Jika Anda tidak menerima email dalam beberapa menit, silakan periksa folder spam Anda.",
      token,
    };
  } catch (error) {
    console.error("Error in sendResetPasswordEmail:", error);
    return {
      status: 500,
      message:
        "Terjadi kesalahan saat mengirim email. Silakan coba lagi nanti atau hubungi dukungan kami.",
    };
  }
}

async function sendPasswordChangedEmail(email: string, name: string) {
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
      subject: "Reset Kata Sandi Berhasil",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);">
        <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">Foto Studio</h1>
          <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">
            Reset Kata Sandi Berhasil
          </h1>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Kata sandi anda sudah direset, sesuai dengan permintaan.
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Jika anda tidak meminta reset kata sandi, kami siap membantumu menjaga keamanan akun. Kunjungi halaman dukungan kami untuk info selengkapnya.
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Terima kasih!
          </p>
          <p style="color: #4b5563; font-size: 16px;">
            Tim Foto Studio
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
  } catch (error) {
    console.error("Error in sendPasswordChangedEmail:", error);
  }
}

function validatePassword(password: string): {
  valid: boolean;
  message?: string;
} {
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const isValidLength = password.length >= 8;

  if (!hasLetter) {
    return {
      valid: false,
      message: "Password harus mengandung setidaknya satu huruf.",
    };
  }
  if (!hasNumber) {
    return {
      valid: false,
      message: "Password harus mengandung setidaknya satu angka.",
    };
  }
  if (!isValidLength) {
    return {
      valid: false,
      message: "Password harus memiliki panjang minimal 8 karakter.",
    };
  }

  return { valid: true };
}

async function resetPassword(
  token: string,
  newPassword: string,
  confirmPassword: string
) {
  try {
    if (newPassword !== confirmPassword) {
      return {
        status: 400,
        message: "Kata sandi dan konfirmasi kata sandi tidak cocok.",
      };
    }

    const validation = validatePassword(newPassword);
    if (!validation.valid) {
      return {
        status: 400,
        message: validation.message,
      };
    }

    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      exp: number;
    };
    const expirationDate = new Date(decoded.exp * 1000);
    const currentDate = new Date();
    if (currentDate > expirationDate) {
      return {
        status: 400,
        message: "Token sudah kedaluwarsa.",
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });
    if (!user) {
      return {
        status: 404,
        message: "Pengguna tidak ditemukan.",
      };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    await sendPasswordChangedEmail(user.email, user.name);

    return {
      status: 200,
      message:
        "Kata sandi berhasil direset. Silakan masuk dengan kata sandi baru Anda.",
    };
  } catch (error) {
    console.error("Error in resetPassword:", error);
    return {
      status: 500,
      message:
        "Tautan pengaturan reset kata sandi Anda sudah kedaluwarsa atau tidak valid.",
    };
  }
}

async function verifyResetToken(token: string) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { exp: number };
    const expirationDate = new Date(decoded.exp * 1000);
    const currentDate = new Date();
    return currentDate <= expirationDate;
  } catch (error) {
    return false;
  }
}

export { sendResetPasswordEmail, resetPassword, verifyResetToken };
