import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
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

interface DecodedToken extends jwt.JwtPayload {
  userId: string;
}

const validDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"];

function isValidEmailFormat(email: string): boolean {
  const atIndex = email.indexOf("@");
  if (atIndex === -1) return false;
  const domain = email.substring(atIndex + 1);
  if (domain.indexOf(".") === -1) return false;
  return validDomains.includes(domain);
}

async function sendWelcomeEmail(email: string, name: string) {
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
      subject: "Selamat Datang di Foto Studio",
      html: `
        <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1);">
          <h1 style="color: #1f2937; font-size: 28px; font-weight: 700; margin-bottom: 20px; text-align: center;">
            Terima Kasih Telah Mendaftar!
          </h1>
          <h1 style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Hai ${name},
          </h1>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Selamat datang di sistem pemesanan foto studio kami!
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Anda sekarang dapat mulai menggunakan sistem kami untuk memesan sesi foto. Silakan masuk ke akun Anda menggunakan tautan di bawah ini:
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            <a href="${FRONTEND_URL}/login" style="color: #1d4ed8; text-decoration: none;">Masuk ke Akun Anda</a>
          </p>
          <p style="color: #4b5563; font-size: 16px; margin-bottom: 16px;">
            Jika Anda memiliki pertanyaan atau memerlukan bantuan, silakan hubungi kami di <a href="mailto:fotostudioapi@gmail.com" style="color: #1d4ed8; text-decoration: none;">fotostudioapi@gmail.com</a>.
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
      message: "Email selamat datang telah dikirim.",
    };
  } catch (error) {
    console.error("Error in sendWelcomeEmail:", error);
    return { status: 500, message: "Kesalahan server internal" };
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

export async function registerUser(
  name: string,
  email: string,
  phoneNumber: string,
  password: string,
  confirmPassword: string
) {
  try {
    if (!name || !email || !phoneNumber ||  !password || !confirmPassword) {
      return {
        status: 400,
        message:
          "Nama, email, phoneNumber, password, dan konfirmasi password diperlukan. Silakan isi semua kolom yang diperlukan.",
      };
    }

    if (!isValidEmailFormat(email)) {
      return {
        status: 400,
        message:
          "Format email tidak valid. Silakan gunakan alamat email dari domain yang diperbolehkan.",
      };
    }

    if (password !== confirmPassword) {
      return {
        status: 400,
        message: "Password dan konfirmasi password tidak cocok.",
      };
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      return {
        status: 400,
        message: passwordValidation.message,
      };
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return {
        status: 400,
        message:
          "Email telah terdaftar. Silakan gunakan email lain atau masuk.",
      };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        phoneNumber,
        password: hashedPassword,
        profile: {
          create: {
            username: name.split(" ")[0],
            email,
            phoneNumber: "",
          },
        },
      },
      include: {
        profile: true,
      },
    });

    await sendWelcomeEmail(email, name);

    const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return {
      status: 200,
      message:
        "Pendaftaran berhasil. Silakan periksa email Anda untuk pesan selamat datang.",
      user: { id: newUser.id, name: newUser.name, email: newUser.email },
      token,
    };
  } catch (error) {
    console.error("Error in registerUser:", error);
    return { status: 500, message: "Terjadi kesalahan pada server" };
  }
}

export async function authenticateUser(email: string, password: string) {
  try {
    if (!isValidEmailFormat(email)) {
      return {
        status: 400,
        message:
          "Format email tidak valid. Silakan gunakan alamat email dari domain yang diperbolehkan.",
      };
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 400,
        message: "Email atau password tidak valid. Silakan coba lagi.",
      };
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return {
        status: 400,
        message: "Email atau password tidak valid. Silakan coba lagi.",
      };
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return {
      status: 200,
      message: "Autentikasi berhasil.",
      user: { id: user.id, name: user.name, email: user.email },
      token,
    };
  } catch (error) {
    console.error("Error in authenticateUser:", error);
    return {
      status: 500,
      message: "Kesalahan server. Silakan coba lagi nanti.",
    };
  }
}

export function refreshToken(token: string): string {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      ignoreExpiration: true,
    }) as DecodedToken;
    const newToken = jwt.sign({ userId: decoded.userId }, JWT_SECRET, {
      expiresIn: "30d",
    });
    return newToken;
  } catch (error) {
    console.error("Error refreshing token:", error);

    throw new Error("Token tidak valid");
  }
}

export function isTokenExpiringSoon(
  token: string,
  thresholdInMinutes = 10
): boolean {
  const decoded = jwt.decode(token) as DecodedToken | null;
  if (!decoded || !decoded.exp) {
    return false;
  }
  const currentTime = Math.floor(Date.now() / 1000);
  const remainingTime = decoded.exp - currentTime;
  const thresholdInSeconds = thresholdInMinutes * 60;

  return remainingTime < thresholdInSeconds;
}