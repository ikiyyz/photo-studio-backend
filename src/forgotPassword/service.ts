import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import prisma from "../lib/db";
import { google } from "googleapis";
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

async function sendResetPasswordEmail(email: string) {
  try {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return {
        status: 404,
        message: "Email tidak terdaftar. Periksa kembali alamat email Anda.",
      };
    }

    const token = jwt.sign({ userId: user.id }, JWT_SECRET, {
      expiresIn: "1h",
    });
    const resetLink = `${FRONTEND_URL}/reset-password/${token}`;
    const expirationDate = new Date();
    expirationDate.setMinutes(expirationDate.getMinutes() + 60);
    const formattedExpirationDate = expirationDate.toLocaleString("en-US", {
      timeZone: "Asia/Jakarta",
      hour12: true,
    });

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
      subject: "Permintaan Reset Kata Sandi",
      html: `
            <div style="border-collapse:collapse;border-spacing:0px;background-color:#f9fafb;padding:20px;border-radius:8px;box-shadow:0 4px 8px rgba(0, 0, 0, 0.1);max-width:600px;margin:0 auto;font-family:Arial, sans-serif;">
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;">
                <tbody>
                  <tr style="border-collapse:collapse;">
                    <td align="center" style="padding:0;margin:0;">
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                        <tbody>
                          <tr style="border-collapse:collapse;">
                            <td bgcolor="#ffffff" align="center" style="padding:25px 20px 5px;margin:0;">
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse;">
                            <td bgcolor="#ffffff" align="center" style="padding:5px 20px;">
                              <h2 style="color:#333333;font-size:24px;font-weight:600;margin-bottom:16px;text-align:left;">
                                Permintaan Reset Kata Sandi
                              </h2>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Hai ${user.name},
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Kami menerima permintaan untuk mengatur ulang kata sandi akun Anda. Untuk mengatur ulang kata sandi, silakan klik tombol di bawah ini.
                              </p>
                              <p style="text-align:center;margin-bottom:20px;">
                                <a href="${resetLink}" style="display:inline-block;padding:10px 16px;color:#ffffff;background-color:#1d4ed8;border-radius:4px;text-decoration:none;font-size:13px;line-height:20px;">
                                  Reset Kata Sandi
                                </a>
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Tautan ini hanya akan berlaku hingga: ${formattedExpirationDate}. Untuk meminta reset kata sandi baru, <a href="${FRONTEND_URL}/forgot-password" style="color:#3b82f6;text-decoration:none;">klik di sini</a>.
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Jika Anda tidak meminta reset kata sandi ini, harap segera hubungi kami di <a href="mailto:help@fotostudio.co" style="color:#1d4ed8;text-decoration:none;">help@fotostudio.co</a>.
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Terima kasih!
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;text-align:left;">
                                Tim Foto Studio
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse;">
                            <td align="center" style="padding-top:20px;padding-bottom:20px;">
                              <footer style="background-color:#f9fafb;padding:20px;border-radius:0 0 8px 8px;text-align:center;">
                                <p style="color:#9ca3af;font-size:12px;margin:0;">
                                  &copy; ${new Date().getFullYear()} Foto Studio. All rights reserved.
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
      message:
        "Email untuk mengatur ulang kata sandi telah dikirim. Jika Anda tidak menerima email dalam beberapa menit, silakan periksa folder spam Anda.",
      token,
    };
  } catch (error) {
    console.error("Error in sendResetPasswordEmail:", error);
    return {
      status: 500,
      message:
        "Terjadi kesalahan saat mengirim email. Silakan coba lagi nanti atau hubungi dukungan kami.",
    };
  }
}

async function sendPasswordChangedEmail(email: string, name: string) {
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
      subject: "Reset Kata Sandi Berhasil",
      html: `
            <div style="border-collapse:collapse;border-spacing:0px;background-color:#f9fafb;padding:20px;border-radius:8px;box-shadow:0 4px 8px rgba(0, 0, 0, 0.1);max-width:600px;margin:0 auto;font-family:Arial, sans-serif;">
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;">
                <tbody>
                  <tr style="border-collapse:collapse;">
                    <td align="center" style="padding:0;margin:0;">
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                        <tbody>
                          <tr style="border-collapse:collapse;">
                            <td bgcolor="#ffffff" align="center" style="padding:25px 20px 5px;margin:0;">
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse;">
                            <td bgcolor="#ffffff" align="left" style="padding:5px 20px;">
                              <h2 style="color:#333333;font-size:24px;font-weight:600;margin-bottom:16px;text-align:left;">
                                Reset Kata Sandi Berhasil
                              </h2>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Kata sandi Anda sudah direset, sesuai dengan permintaan.
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Jika Anda tidak meminta reset kata sandi, kami siap membantumu menjaga keamanan akun. Kunjungi halaman dukungan kami untuk info selengkapnya.
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;margin-bottom:10px;text-align:left;">
                                Terima kasih!
                              </p>
                              <p style="color:#4b5563;font-size:14px;line-height:21px;text-align:left;">
                                Tim Foto Studio
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse;">
                            <td align="center" style="padding-top:20px;padding-bottom:20px;">
                              <footer style="background-color:#f9fafb;padding:20px;border-radius:0 0 8px 8px;text-align:center;">
                                <p style="color:#9ca3af;font-size:12px;margin:0;">
                                  &copy; ${new Date().getFullYear()} Foto Studio. All rights reserved.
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
  } catch (error) {
    console.error("Error in sendPasswordChangedEmail:", error);
  }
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

async function resetPassword(
  token: string,
  newPassword: string,
  confirmPassword: string
) {
  try {
    if (newPassword !== confirmPassword) {
      return {
        status: 400,
        message: "Kata sandi dan konfirmasi kata sandi tidak cocok.",
      };
    }

    const validation = validatePassword(newPassword);
    if (!validation.valid) {
      return {
        status: 400,
        message: validation.message,
      };
    }

    const decoded = jwt.verify(token, JWT_SECRET) as {
      userId: string;
      exp: number;
    };
    const expirationDate = new Date(decoded.exp * 1000);
    const currentDate = new Date();
    if (currentDate > expirationDate) {
      return {
        status: 400,
        message: "Token sudah kedaluwarsa.",
      };
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
    });
    if (!user) {
      return {
        status: 404,
        message: "Pengguna tidak ditemukan.",
      };
    }

    const hashedPassword = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    await sendPasswordChangedEmail(user.email, user.name);

    return {
      status: 200,
      message:
        "Kata sandi berhasil direset. Silakan masuk dengan kata sandi baru Anda.",
    };
  } catch (error) {
    console.error("Error in resetPassword:", error);
    return {
      status: 500,
      message:
        "Tautan pengaturan reset kata sandi Anda sudah kedaluwarsa atau tidak valid.",
    };
  }
}

async function verifyResetToken(token: string) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { exp: number };
    const expirationDate = new Date(decoded.exp * 1000);
    const currentDate = new Date();
    return currentDate <= expirationDate;
  } catch (error) {
    return false;
  }
}

export { sendResetPasswordEmail, resetPassword, verifyResetToken };
