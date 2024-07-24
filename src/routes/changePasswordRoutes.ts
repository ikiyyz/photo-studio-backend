import express, { Request, Response } from "express";
import {
  sendChangePasswordEmail,
  changePassword,
  verifyChangePasswordToken,
} from "../service/changePasswordService";

const router = express.Router();

router.post("/change-password-request", async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ message: "Email diperlukan." });
  }
  const result = await sendChangePasswordEmail(email);
  return res
    .status(result.status)
    .json({ message: result.message, token: result.token });
});

router.post("/change-password", async (req: Request, res: Response) => {
  const { token, oldPassword, newPassword, confirmPassword } = req.body;
  if (!token || !oldPassword || !newPassword || !confirmPassword) {
    return res.status(400).json({
      message:
        "kata sandi lama, kata sandi baru, dan konfirmasi kata sandi diperlukan.",
    });
  }
  const result = await changePassword(
    token,
    oldPassword,
    newPassword,
    confirmPassword
  );
  return res.status(result.status).json({ message: result.message });
});

router.get("/change-password/:token", async (req: Request, res: Response) => {
  const { token } = req.params;
  const isValid = await verifyChangePasswordToken(token);
  if (isValid) {
    res.redirect(`${process.env.FRONTEND_URL}/change-password/${token}`);
  } else {
    res
      .status(400)
      .json({ message: "Token tidak valid atau telah kedaluwarsa." });
  }
});

export default router;
