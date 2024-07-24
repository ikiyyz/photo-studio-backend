import bcrypt from "bcryptjs";
import prisma from "../lib/db";
import { google } from "googleapis";
import jwt from "jsonwebtoken";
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

export async function sendChangePasswordEmail(email: string) {
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 404,
        message: "Email tidak terdaftar.",
      };
    }

    const token = jwt.sign({ email: user.email }, JWT_SECRET, {
      expiresIn: "1h",
    });
    const resetLink = `${FRONTEND_URL}/change-password/${token}`;
    const expirationDate = new Date();
    expirationDate.setMinutes(expirationDate.getMinutes() + 60);
    const formattedExpirationDate = expirationDate.toLocaleString("id-ID", {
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
      subject: "Permintaan Perubahan Kata Sandi",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); text-align: left;">
          <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">Foto Studio</h1>
          <h2 style="color: #1f2937; font-size: 24px; font-weight: 700; margin-bottom: 16px; text-align: center;">Hi ${user.name},</h2>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Kami menerima permintaan untuk memperbarui kata sandi akun Anda. Untuk memperbarui kata sandi, silakan klik tombol di bawah ini.
          </p>
          <p style="text-align: center; margin-bottom: 20px;">
            <a href="${resetLink}" style="display: inline-block; padding: 12px 24px; font-size: 16px; color: #ffffff; background-color: #000000; border-radius: 5px; text-decoration: none; font-weight: bold;">
              Perbarui Kata Sandi
            </a>
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Tautan ini hanya akan berlaku hingga: ${formattedExpirationDate}. Untuk meminta perbarui kata sandi baru, <a href="${FRONTEND_URL}/change-password-request" style="color: #3b82f6; text-decoration: none;">klik di sini</a>.
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Jika Anda tidak meminta perbarui kata sandi ini, harap segera hubungi fotostudioapi@gmail.com.
          </p>
          <p style="color: #4b5563; font-size: 16px;">
            Terima kasih!
          </p>
          <p style="color: #4b5563; font-size: 16px;">
            Tim Foto Studio
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return {
      status: 200,
      message: "Email permintaan perubahan kata sandi telah dikirim.",
      token,
    };
  } catch (error) {
    console.error("Error in sendChangePasswordEmail:", error);
    return {
      status: 500,
      message: "Terjadi kesalahan saat mengirim email.",
    };
  }
}

export async function sendChangePasswordConfirmationEmail(email: string) {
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
      subject: "Kata Sandi Berhasil Diperbarui",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); text-align: left;">
          <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">Foto Studio</h1>
          <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">
             Kata Sandi Berhasil Diperbarui
          </h1>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Kata sandi Anda sudah diperbarui, sesuai dengan permintaan.
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Jika Anda tidak meminta perubahan kata sandi ini, harap hubungi dukungan kami segera untuk memastikan keamanan akun Anda.
          </p>
          <p style="color: #4b5563; font-size: 16px;">
            Terima kasih!
          </p>
          <p style="color: #4b5563; font-size: 16px;">
            Tim Foto Studio
          </p>
        </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return {
      status: 200,
      message: "Email konfirmasi perubahan kata sandi telah dikirim.",
    };
  } catch (error) {
    console.error("Error in sendChangePasswordConfirmationEmail:", error);
    return {
      status: 500,
      message:
        "Terjadi kesalahan saat mengirim email. Silakan coba lagi nanti atau hubungi dukungan kami.",
    };
  }
}

export async function changePassword(
  token: string,
  oldPassword: string,
  newPassword: string,
  confirmPassword: string
) {
  try {
    const decoded: any = jwt.verify(token, JWT_SECRET);

    if (!decoded || !decoded.email) {
      return {
        status: 401,
        message:
          "Tautan pengaturan ulang kata sandi Anda sudah kedaluwarsa atau tidak valid.",
      };
    }

    const { email } = decoded;
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 404,
        message: "Email tidak terdaftar. Periksa kembali alamat email Anda.",
      };
    }

    const passwordMatch = await bcrypt.compare(oldPassword, user.password);
    if (!passwordMatch) {
      return {
        status: 401,
        message: "Kata sandi lama tidak cocok.",
      };
    }

    const passwordValidation = validatePassword(newPassword);
    if (!passwordValidation.valid) {
      return {
        status: 400,
        message: passwordValidation.message,
      };
    }

    if (newPassword !== confirmPassword) {
      return {
        status: 400,
        message: "Kata sandi baru dan konfirmasi kata sandi tidak cocok.",
      };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { email },
      data: { password: hashedPassword },
    });

    await sendChangePasswordConfirmationEmail(email);
    return {
      status: 200,
      message: "Kata sandi berhasil diperbarui.",
    };
  } catch (error) {
    console.error("Error in changePassword:", error);
    return {
      status: 500,
      message:
        "Tautan pengaturan ulang kata sandi Anda sudah kedaluwarsa atau tidak valid.",
    };
  }
}

export async function verifyChangePasswordToken(token: string) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { email: string };
    return !!decoded.email;
  } catch (error) {
    return false;
  }
}
