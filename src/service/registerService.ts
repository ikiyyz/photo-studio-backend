import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const JWT_SECRET = process.env.JWT_SECRET || "your_super_secret_key_here";
const JWT_EXPIRATION = "1h";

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

    const token = jwt.sign(
      { userId: newUser.id, userEmail: newUser.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRATION }
    );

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
