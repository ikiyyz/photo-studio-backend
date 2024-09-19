// routes/auth.ts
import express, { Request, Response } from "express";
import passport from "passport";
import jwt from "jsonwebtoken";
import { authenticateUser } from "./service";

const router = express.Router();

const FRONTEND_URL = process.env.FRONTEND_URL as string;
const JWT_SECRET = process.env.JWT_SECRET as string;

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

<<<<<<< HEAD
// Google OAuth
router.get(
  "/auth/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],
  })
);

router.get(
  "/auth/google/callback",
  passport.authenticate("google", {
    failureRedirect: `${FRONTEND_URL}/login?error=authentication_failed`,
  }),
  (req: Request, res: Response) => {
    if (req.user) {
      const token = jwt.sign({ userId: (req.user as any).id }, JWT_SECRET, {
        expiresIn: "30d",
      });
      res.redirect(`${FRONTEND_URL}/auth/callback?token=${token}`);
    } else {
      res.redirect(`${FRONTEND_URL}/login?error=authentication_failed`);
=======
router.get("/auth/google", passport.authenticate("google", {
  scope: ["profile", "email"]
}));

router.get("/auth/google/callback",
  passport.authenticate("google", { failureRedirect: `${FRONTEND_URL}/login?error=authentication_failed`, session: false }),
  (req: Request, res: Response) => {
    if (req.user) {
      const user = req.user as any;
      const token = jwt.sign({ userId: user.id, userEmail: user.email }, JWT_SECRET, { expiresIn: "30d" });
      // Kirim token ke frontend dan sertakan informasi profil
      res.redirect(`${FRONTEND_URL}/login?token=${token}&name=${user.name}&email=${user.email}`);
>>>>>>> origin/gyan
    }
  }
);

export default router;
