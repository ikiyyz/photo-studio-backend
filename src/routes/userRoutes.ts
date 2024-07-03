import express, { Request, Response } from "express";
import {
  getUsers,
  getUserById,
  getUserProfile,
  verifyToken,
  refreshToken,
  isTokenExpiringSoon,
} from "../service/userService";

const router = express.Router();

router.get("/users", async (_req: Request, res: Response) => {
  try {
    const users = await getUsers();
    res.json(users);
  } catch (error) {
    console.error("Error fetching users:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/users/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  try {
    const user = await getUserById(id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

router.get("/profile", async (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ message: "Authorization token missing or invalid" });
  }

  const token = authHeader.split(" ")[1];
  try {
    if (isTokenExpiringSoon(token)) {
      const newToken = refreshToken(token);
      res.setHeader("Authorization", `Bearer ${newToken}`);
    }

    const decoded = verifyToken(token);
    const user = await getUserProfile(decoded.userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.json({ email: user.email });
  } catch (error) {
    console.error("Error in profile route:", error);

    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
