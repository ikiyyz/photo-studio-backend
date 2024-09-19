import express, { Request, Response } from "express";
import { registerUser } from "./service";
import passport from "passport";
import jwt from "jsonwebtoken";

const router = express.Router();
const FRONTEND_URL = process.env.FRONTEND_URL as string;
const JWT_SECRET = process.env.JWT_SECRET as string;

router.post("/register", async (req: Request, res: Response) => {
  const { name, email, phoneNumber, password, confirmPassword } = req.body;

  try {
    if (password !== confirmPassword) {
      return res
        .status(400)
        .json({ message: "Password dan konfirmasi password tidak cocok." });
    }

    const result = await registerUser(
      name,
      email,
      phoneNumber,
      password,
      confirmPassword
    );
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

router.get(
  "/auth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
  })
);

router.get(
  "/auth/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${FRONTEND_URL}/register?error=authentication_failed`,
    session: false,
  }),
  (req: Request, res: Response) => {
    if (req.user) {
      const user = req.user as any;
      const token = jwt.sign(
        { userId: user.id, userEmail: user.email },
        JWT_SECRET,
        { expiresIn: "30d" }
      );

      res.redirect(
        `${FRONTEND_URL}/?token=${token}&name=${user.name}&email=${user.email}`
      );
    } else {
      res.redirect(`${FRONTEND_URL}/register?error=authentication_failed`);
    }
  }
);

export default router;
