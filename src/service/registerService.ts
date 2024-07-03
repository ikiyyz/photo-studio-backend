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

export async function registerUser(
  name: string,
  email: string,
  password: string
) {
  try {
    if (!name || !email || !password) {
      return {
        status: 400,
        message:
          "Nama, email, dan kata sandi diperlukan. Mohon lengkapi semua bidang yang diperlukan.",
      };
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return {
        status: 400,
        message:
          "Pengguna dengan email ini sudah ada. Mohon gunakan email lain atau masuk.",
      };
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
    });

    const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return {
      status: 200,
      message: "Pendaftaran pengguna berhasil",
      user: { id: newUser.id, name: newUser.name, email: newUser.email },
      token,
    };
  } catch (error) {
    console.error("Kesalahan dalam registerUser:", error);

    return { status: 500, message: "Terjadi kesalahan pada server" };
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
