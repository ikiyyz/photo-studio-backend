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
          "Invalid email. Please check your email address and try again.",
      };
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return {
        status: 400,
        message: "Invalid password. Please check your password and try again.",
      };
    }

    const token = jwt.sign(
      { userId: user.id, userEmail: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRATION }
    );

    return { status: 200, message: "Login successful", token };
  } catch (error) {
    console.error("Error in authenticateUser:", error);

    return { status: 500, message: "Internal server error" };
  }
}
