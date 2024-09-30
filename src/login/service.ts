import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../lib/db";
import passport from "passport";

const JWT_SECRET = process.env.JWT_SECRET as string;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET tidak didefinisikan dalam variabel lingkungan");
}

// Google OAuth
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.CLIENT_ID as string,
      clientSecret: process.env.CLIENT_SECRET as string,
      callbackURL: "/auth/google/callback",
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const user = await authenticateGoogleUser(profile);
        done(null, user);
      } catch (error) {
        done(error);
      }
    }
  )
);

passport.serializeUser((user: any, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id: string, done) => {
  try {
    const user = await getUserById(id);
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

const validDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"];

function isValidEmailFormat(email: string): boolean {
  const atIndex = email.indexOf("@");
  if (atIndex === -1) return false;

  const domain = email.substring(atIndex + 1);
  if (domain.indexOf(".") === -1) return false;

  return validDomains.includes(domain);
}

export async function authenticateUser(
  email: string,
  password: string = "",
  isGoogleLogin: boolean = false
) {
  try {
    if (!isValidEmailFormat(email)) {
      return {
        status: 400,
        message: "Format email tidak valid. Periksa kembali alamat email Anda.",
      };
    }

    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return {
        status: isGoogleLogin ? 302 : 400,
        message: isGoogleLogin
          ? "User tidak ditemukan, arahkan ke pendaftaran."
          : "Email tidak terdaftar. Periksa kembali alamat email Anda.",
        redirectUrl: isGoogleLogin ? "/register" : undefined,
      };
    }

    if (!isGoogleLogin) {
      const isValidPassword = await bcrypt.compare(password, user.password);
      if (!isValidPassword) {
        return {
          status: 400,
          message: "Kata sandi tidak valid. Periksa kembali kata sandi Anda.",
        };
      }
    }

    const token = jwt.sign(
      { userId: user.id, userEmail: user.email },
      JWT_SECRET,
      { expiresIn: "30d" }
    );

    return { status: 200, message: "Login berhasil", token };
  } catch (error) {
    console.error("Error in authenticateUser:", error);
    return {
      status: 500,
      message: "Kesalahan server. Silakan coba lagi nanti.",
    };
  }
}

export async function authenticateGoogleUser(profile: any) {
  try {
    const email = profile.emails[0].value;
    const user = await prisma.user.upsert({
      where: { email },
      update: {
        googleId: profile.id,
        name: profile.displayName,
      },
      create: {
        email,
        googleId: profile.id,
        name: profile.displayName,
        password: "",
        phoneNumber: "",
      },
    });
    return user;
  } catch (error) {
    console.error("Error in authenticateGoogleUser:", error);
    throw new Error("Kesalahan server. Silakan coba lagi nanti.");
  }
}

export async function getUserById(id: string) {
  try {
    return await prisma.user.findUnique({ where: { id } });
  } catch (error) {
    console.error("Error in getUserById:", error);
    throw new Error("Kesalahan server. Silakan coba lagi nanti.");
  }
}
