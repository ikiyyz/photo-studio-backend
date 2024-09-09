import prisma from "../lib/db";
import nodemailer from "nodemailer";
import { google } from "googleapis";
import dotenv from "dotenv";

dotenv.config();

const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;
const FRONTEND_URL = process.env.FRONTEND_URL as string;

if (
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

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    type: "OAuth2",
    user: EMAIL_USER,
    clientId: CLIENT_ID,
    clientSecret: CLIENT_SECRET,
    refreshToken: REFRESH_TOKEN,
  },
});

interface ReviewData {
  userId: string;
  bookingId: string;
  rating: number;
  comment?: string;
}

export async function createReview(data: ReviewData) {
  const { userId, bookingId, rating, comment } = data;

  try {
    const existingReview = await prisma.review.findUnique({
      where: { userId_bookingId: { userId, bookingId } },
    });

    if (existingReview) {
      throw new Error("Ulasan untuk booking ini sudah ada.");
    }

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new Error("Booking tidak ditemukan.");
    }

    if (!booking.isArchived) {
      throw new Error(
        "Ulasan hanya dapat diberikan pada booking yang sudah diarsipkan."
      );
    }

    return await prisma.review.create({
      data: {
        userId,
        bookingId,
        rating,
        comment,
      },
    });
  } catch (error) {
    console.error("Error creating review:", error);
    throw new Error("Error creating review");
  }
}

export async function getReviewsByBookingId(bookingId: string) {
  try {
    return await prisma.review.findMany({
      where: { bookingId },
      include: { user: true },
    });
  } catch (error) {
    console.error("Error fetching reviews by booking ID:", error);
    throw new Error("Error fetching reviews by booking ID");
  }
}

export async function sendReviewRequestEmail(
  email: string,
  bookingId: string,
  user: { name: string }
) {
  try {
    const reviewPageUrl = `${FRONTEND_URL}/reviews/booking/${bookingId}`;

    const mailOptions = {
      from: EMAIL_USER,
      to: email,
      subject: "Ulasan untuk Booking Anda",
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
                                Terima Kasih atas Booking Anda!
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td bgcolor="#ffffff" align="center" style="Margin:0;padding:5px 20px;">
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Hai ${user.name},
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Kami berharap Anda puas dengan layanan kami dan ingin mendengar pendapat Anda tentang pengalaman Anda.
                              </p>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Silakan berikan ulasan mengenai pengalaman Anda dengan layanan kami melalui tautan berikut:
                              </p>
                              <div style="text-align:center; margin:20px 0;">
                                <a href="${reviewPageUrl}" style="display:inline-block;padding:10px 16px;font-family:Arial, sans-serif;color:#ffffff;background-color:#1d4ed8;border-radius:4px;text-decoration:none;font-size:13px;line-height:20px;">Tulis Ulasan</a>
                              </div>
                              <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#4b5563;font-size:14px;text-align:left;margin-bottom:10px;">
                                Terima kasih atas feedback Anda!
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

    console.log("Review request email sent successfully.");
  } catch (error) {
    console.error("Error sending review request email:", error);
  }
}
