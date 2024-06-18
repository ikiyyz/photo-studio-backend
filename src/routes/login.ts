import express, { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "your_super_secret_key_here";
const JWT_EXPIRATION = "1h";

router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign(
      { userId: user.id, userEmail: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRATION }
    );

    res.json({ message: "Login successful", token });
  } catch (error) {
    console.error("Error in login:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
