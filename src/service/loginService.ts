import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables");
}

interface DecodedToken extends jwt.JwtPayload {
  userId: string;
}

export async function authenticateUser(email: string, password: string) {
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 400,
        message:
          "Email tidak valid. Mohon periksa kembali alamat email Anda dan coba lagi.",
      };
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return {
        status: 400,
        message:
          "Kata sandi tidak valid. Mohon periksa kembali kata sandi Anda dan coba lagi.",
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

    return { status: 500, message: "Kesalahan server internal" };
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

    throw new Error("Invalid token");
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
