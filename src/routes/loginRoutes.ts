import express, { Request, Response } from "express";
import { authenticateUser } from "../service/loginService";

const router = express.Router();

router.post("/login", async (req: Request, res: Response) => {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email dan kata sandi diperlukan." });
    }

    const result = await authenticateUser(email, password);
    return res
      .status(result.status)
      .json({ message: result.message, token: result.token });
  } catch (error) {
    console.error("Error in login:", error);

    return res.status(500).json({ message: "Kesalahan server internal" });
  }
});

export default router;
