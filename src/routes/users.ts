import express, { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "your_super_secret_key_here";

interface AuthenticatedRequest extends Request {
  user?: { userId: string; userEmail: string };
}

const verifyToken = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      userEmail: string;
    };
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ message: "Invalid token" });
  }
};

router.get(
  "/users",
  verifyToken,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const allUsers = await prisma.user.findMany();
      res.json(allUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
);

router.get(
  "/users/:id",
  verifyToken,
  async (req: AuthenticatedRequest, res: Response) => {
    const { id } = req.params;
    try {
      const user = await prisma.user.findUnique({ where: { id: String(id) } });
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Internal server error" });
    }
  }
);

export default router;
