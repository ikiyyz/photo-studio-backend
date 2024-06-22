import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET || "your_super_secret_key_here";
const JWT_EXPIRATION = "1h";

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
      { expiresIn: JWT_EXPIRATION }
    );

    return { status: 200, message: "Login berhasil", token };
  } catch (error) {
    console.error("Error in authenticateUser:", error);

    return { status: 500, message: "Kesalahan server internal" };
  }
}
