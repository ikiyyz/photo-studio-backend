import jwt, { JwtPayload } from "jsonwebtoken";
import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined in environment variables");
}

interface DecodedToken extends JwtPayload {
  userId: string;
}

export async function getUserProfile(userId: string) {
  try {
    return await prisma.user.findUnique({
      where: { id: userId },
      select: { profile: true, name: true, email: true, phoneNumber: true },
    });
  } catch (error) {
    console.error("Error fetching user profile:", error);
    throw new Error("Error fetching user profile");
  }
}

export async function getUsers() {
  try {
    const users = await prisma.user.findMany({
      include: {
        profile: true,
      },
    });
    return users;
  } catch (error) {
    console.error("Error fetching users:", error);
    throw new Error("Error fetching users");
  }
}

export async function getUserById(id: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: String(id) },
      include: {
        profile: true,
      },
    });
    return user;
  } catch (error) {
    console.error("Error fetching user:", error);
    throw new Error("Error fetching user");
  }
}

export function verifyToken(token: string): DecodedToken {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as DecodedToken;
    if (typeof decoded === "object" && "userId" in decoded) {
      return decoded;
    }
    throw new Error("Invalid token payload");
  } catch (error) {
    console.error("Error verifying token:", error);
    throw new Error("Invalid token");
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
