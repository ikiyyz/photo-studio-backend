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
          "Name, email, and password are required. Please provide all required fields.",
      };
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return {
        status: 400,
        message:
          "User with this email already exists. Please use a different email or login.",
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
      message: "User registered successfully",
      user: { id: newUser.id, name: newUser.name, email: newUser.email },
      token,
    };
  } catch (error) {
    console.error("Error in registerUser:", error);

    return { status: 500, message: "Internal server error" };
  }
}
