import express, { Request, Response } from "express";
import {
  sendResetPasswordEmail,
  resetPassword,
  verifyResetToken,
} from "../service/forgotPasswordService";

const router = express.Router();

router.post("/forgot-password", async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "Email diperlukan." });
  }
  const result = await sendResetPasswordEmail(email);
  return res
    .status(result.status)
    .json({ message: result.message, token: result.token });
});

router.post("/reset-password", async (req: Request, res: Response) => {
  const { token, newPassword, confirmPassword } = req.body;
  if (!token || !newPassword || !confirmPassword) {
    return res.status(400).json({ message: "kata sandi baru diperlukan." });
  }
  const result = await resetPassword(token, newPassword, confirmPassword);
  return res.status(result.status).json({ message: result.message });
});

router.get("/reset-password/:token", async (req: Request, res: Response) => {
  const { token } = req.params;
  const isValid = await verifyResetToken(token);
  if (isValid) {
    res.redirect(`${process.env.FRONTEND_URL}/reset-password/${token}`);
  } else {
    res
      .status(400)
      .json({ message: "Token tidak valid atau telah kedaluwarsa." });
  }
});

export default router;
