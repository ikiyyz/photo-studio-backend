import { google } from "googleapis";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import prisma from "../lib/db";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
const nodemailer = require("nodemailer");

const JWT_SECRET = process.env.JWT_SECRET as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;
const FRONTEND_URL = process.env.FRONTEND_URL as string;

if (
  !JWT_SECRET ||
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER ||
  !FRONTEND_URL
) {
  throw new Error("Environment variables must be defined");
}

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

interface DecodedToken extends jwt.JwtPayload {
  userId: string;
}

const validDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com"];

function isValidEmailFormat(email: string): boolean {
  const atIndex = email.indexOf("@");
  if (atIndex === -1) return false;
  const domain = email.substring(atIndex + 1);
  if (domain.indexOf(".") === -1) return false;
  return validDomains.includes(domain);
}

async function sendWelcomeEmail(email: string, name: string) {
  try {
    const accessToken = await oAuth2Client.getAccessToken();
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        type: "OAuth2",
        user: EMAIL_USER,
        clientId: CLIENT_ID,
        clientSecret: CLIENT_SECRET,
        refreshToken: REFRESH_TOKEN,
        accessToken: accessToken.token,
      },
    });
    const mailOptions = {
      from: EMAIL_USER,
      to: email,
      subject: "Selamat Datang di Photo Studio",
      html: `
            <div style="border-collapse:collapse;border-spacing:0px;background-color:#f9fafb;padding:20px;border-radius:8px;box-shadow:0 4px 8px rgba(0, 0, 0, 0.1);max-width:600px;margin:0 auto;">
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;">
                <tbody>
                  <tr style="border-collapse:collapse">
                    <td valign="top" align="center" style="padding:0;Margin:0;width:600px">
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td bgcolor="#ffffff" align="center" style="Margin:0;padding:25px 20px 5px;">
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:36px;color:#333333;font-size:24px;text-align:left;">
                                Terima Kasih Telah Mendaftar!
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td bgcolor="#ffffff" align="center" style="Margin:0;padding:5px 20px;">
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Hai ${name},
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Selamat datang di sistem pemesanan Photo Studio kami!
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Anda sekarang dapat mulai menggunakan sistem kami untuk memesan sesi foto. Silakan masuk ke akun Anda menggunakan tautan di bawah ini:
                              </p>
                              <div style="text-align:center; margin:20px 0;">
                                <a href="${FRONTEND_URL}/login" style="display:inline-block;padding:10px 16px;font-family:Arial, sans-serif;color:#ffffff;background-color:#1d4ed8;border-radius:4px;text-decoration:none;font-size:13px;line-height:20px;">Masuk ke Akun Anda</a>
                              </div>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Jika Anda memiliki pertanyaan atau memerlukan bantuan, silakan hubungi kami di <a href="mailto:help@fotostudio.co" style="color: #1d4ed8; text-decoration: none;">help@fotostudio.co</a>.
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Terima kasih!
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:0;">
                                Tim Foto Studio
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td align="center" style="Margin:0;padding-top:20px;padding-bottom:20px;">
                              <footer style="background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; text-align: center;">
                                <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                                  &copy; ${new Date().getFullYear()} Photo Studio. All rights reserved.
                                </p>
                              </footer>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
      `,
    };

    await transporter.sendMail(mailOptions);
    return {
      status: 200,
      message: "Email selamat datang telah dikirim.",
    };
  } catch (error) {
    console.error("Error in sendWelcomeEmail:", error);
    return { status: 500, message: "Kesalahan server internal" };
  }
}

function isValidPhoneNumber(phoneNumber: string): boolean {
  const parsedPhoneNumber = parsePhoneNumberFromString(phoneNumber, "ID");

  if (!parsedPhoneNumber || !parsedPhoneNumber.isValid()) {
    return false;
  }

  const digitCount: { [digit: string]: number } = {};
  for (let i = 0; i < phoneNumber.length; i++) {
    const digit = phoneNumber[i];
    if (digit >= "0" && digit <= "9") {
      digitCount[digit] = (digitCount[digit] || 0) + 1;
      if (digitCount[digit] >= 7) {
        return false;
      }
    }
  }

  const { nationalNumber } = parsedPhoneNumber;

  return nationalNumber.length >= 9 && nationalNumber.length <= 15;
}

function validatePassword(password: string): {
  valid: boolean;
  message?: string;
} {
  const hasLetter = /[a-zA-Z]/.test(password);
  const hasNumber = /\d/.test(password);
  const isValidLength = password.length >= 8;

  if (!hasLetter) {
    return {
      valid: false,
      message: "Password harus mengandung setidaknya satu huruf.",
    };
  }
  if (!hasNumber) {
    return {
      valid: false,
      message: "Password harus mengandung setidaknya satu angka.",
    };
  }
  if (!isValidLength) {
    return {
      valid: false,
      message: "Password harus memiliki panjang minimal 8 karakter.",
    };
  }

  return { valid: true };
}

export async function registerUser(
  name: string,
  email: string,
  phoneNumber: string,
  password: string,
  confirmPassword: string,
  googleId?: string
) {
  try {
    if (
      !name ||
      !email ||
      !phoneNumber ||
      (googleId ? true : !password) ||
      (googleId ? true : !confirmPassword)
    ) {
      return {
        status: 400,
        message:
          "Nama, email, phoneNumber, password, dan konfirmasi password diperlukan. Silakan isi semua kolom yang diperlukan.",
      };
    }

    if (googleId) {
      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return {
          status: 400,
          message:
            "Email telah terdaftar. Silakan gunakan email lain atau masuk.",
        };
      }

      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          password: "",
          phoneNumber: "",
          googleId,
          profile: {
            create: {
              name: name.split(" ")[0],
              email,
              phoneNumber,
            },
          },
        },
        include: {
          profile: true,
        },
      });

      const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, {
        expiresIn: "30d",
      });

      return {
        status: 200,
        message: "Pendaftaran berhasil.",
        user: { id: newUser.id, name: newUser.name, email: newUser.email },
        token,
      };
    } else {
      if (!isValidEmailFormat(email)) {
        return {
          status: 400,
          message: "Format email tidak valid.",
        };
      }

      if (!isValidPhoneNumber(phoneNumber)) {
        return {
          status: 400,
          message: "Nomor telepon tidak valid.",
        };
      }

      const existingPhoneNumber = await prisma.user.findUnique({
        where: { phoneNumber },
      });
      if (existingPhoneNumber) {
        return {
          status: 400,
          message: "Nomor telepon telah terdaftar. Silakan gunakan nomor lain.",
        };
      }

      if (password !== confirmPassword) {
        return {
          status: 400,
          message: "Password dan konfirmasi password tidak cocok.",
        };
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.valid) {
        return {
          status: 400,
          message: passwordValidation.message,
        };
      }

      const existingUser = await prisma.user.findUnique({ where: { email } });
      if (existingUser) {
        return {
          status: 400,
          message:
            "Email telah terdaftar. Silakan gunakan email lain atau masuk.",
        };
      }

      const hashedPassword = await bcrypt.hash(password, 10);

      const newUser = await prisma.user.create({
        data: {
          name,
          email,
          phoneNumber,
          password: hashedPassword,
          profile: {
            create: {
              name: name.split(" ")[0],
              email,
              phoneNumber,
            },
          },
        },
        include: {
          profile: true,
        },
      });

      await sendWelcomeEmail(email, name);

      const token = jwt.sign({ userId: newUser.id }, JWT_SECRET, {
        expiresIn: "30d",
      });

      return {
        status: 200,
        message:
          "Pendaftaran berhasil. Silakan periksa email Anda untuk pesan selamat datang.",
        user: { id: newUser.id, name: newUser.name, email: newUser.email },
        token,
      };
    }
  } catch (error) {
    console.error("Error in registerUser:", error);
    return { status: 500, message: "Kesalahan server internal" };
  }
}

export async function loginWithGoogle(_googleId: string, email: string) {
  try {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return {
        status: 400,
        message: "Email tidak ditemukan. Silakan mendaftar terlebih dahulu.",
      };
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: "30d",
    });

    return {
      status: 200,
      message: "Login berhasil.",
      user: { id: user.id, name: user.name, email: user.email },
      token,
    };
  } catch (error) {
    console.error("Error in loginWithGoogle:", error);
    return { status: 500, message: "Kesalahan server internal" };
  }
}

export function refreshToken(token: string): string {
  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      ignoreExpiration: true,
    }) as DecodedToken;
    const newToken = jwt.sign({ userId: decoded.userId }, JWT_SECRET, {
      expiresIn: "30d",
    });
    return newToken;
  } catch (error) {
    console.error("Error refreshing token:", error);

    throw new Error("Token tidak valid");
  }
}

export function isTokenExpiringSoon(
  token: string,
  thresholdInMinutes = 10
): boolean {
  const decoded = jwt.decode(token) as DecodedToken | null;
  if (!decoded || !decoded.exp) {
    return false;
  }
  const currentTime = Math.floor(Date.now() / 1000);
  const remainingTime = decoded.exp - currentTime;
  const thresholdInSeconds = thresholdInMinutes * 60;

  return remainingTime < thresholdInSeconds;
}
