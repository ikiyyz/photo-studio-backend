import express, { Request, Response } from "express";
import { registerUser } from "./service";

const router = express.Router();

router.post("/register", async (req: Request, res: Response) => {
  const { name, email, phoneNumber,  password, confirmPassword } = req.body;

  try {
    const result = await registerUser(name, email, phoneNumber,  password, confirmPassword);
    return res.status(result.status).json({
      message: result.message,
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    console.error("Error in registration:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
