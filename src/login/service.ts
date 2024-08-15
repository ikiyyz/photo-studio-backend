import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET tidak didefinisikan dalam variabel lingkungan");
}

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

export async function authenticateUser(email: string, password: string) {
  try {
    if (!isValidEmailFormat(email)) {
      return {
        status: 400,
        message: "Format email tidak valid. Periksa kembali alamat email Anda.",
      };
    }

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 400,
        message: "Email tidak terdaftar. Periksa kembali alamat email Anda.",
      };
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return {
        status: 400,
        message: "Kata sandi tidak valid. Periksa kembali kata sandi Anda.",
      };
    }

    const token = jwt.sign(
      { userId: user.id, userEmail: user.email },
      JWT_SECRET,
      { expiresIn: "30d" }
    );

    return { status: 200, message: "Login berhasil", token };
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
  const timeLeft = decoded.exp - currentTime;
  const thresholdInSeconds = thresholdInMinutes * 60;

  return timeLeft < thresholdInSeconds;
}
