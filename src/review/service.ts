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
          <style>
            @media only screen and (max-width: 600px) {
              .container {
                padding: 15px !important;
              }

              .container h1 {
                font-size: 28px !important;
              }

              .container h2 {
                font-size: 20px !important;
              }

              .container p,
              .container a {
                font-size: 14px !important;
              }
            }

            @media only screen and (max-width: 480px) {
              .container {
                padding: 10px !important;
              }

              .container h1 {
                font-size: 24px !important;
              }

              .container h2 {
                font-size: 18px !important;
              }

              .container p,
              .container a {
                font-size: 12px !important;
              }
            }
          </style>

          <div class="container" style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
            <h1 style="font-size: 28px; font-weight: bold; color: #1f2937; text-align: center; margin: 0 0 20px 0;">Photo Studio</h1>
            <main style="padding: 0;">
              <h2 style="color: #1f2937; font-size: 24px; font-weight: 700; margin: 0 0 24px 0; padding-left: 16px;">
                <!-- Menambahkan padding kiri -->
                Terima Kasih atas Booking Anda!
              </h2>
              <p style="color: #777777; font-size: 14px; font-weight: 400; margin: 0 0 24px 0; padding-left: 16px;">
                Hai, ${
                  user.name
                }! Kami berharap Anda puas dengan layanan kami. Kami ingin mendengar pendapat Anda tentang pengalaman Anda.
              </p>
              <p style="color: #777777; font-size: 14px; font-weight: 400; margin: 0 0 24px 0; padding-left: 15px;">
                Silakan berikan ulasan mengenai pengalaman Anda dengan layanan kami:
              </p>
              <a href="${reviewPageUrl}" style="display: block; width: fit-content; margin: 0 auto 20px auto; padding: 12px 24px; text-align: center; color: #ffffff; background-color: #4375ff; border-radius: 4px; text-decoration: none; font-size: 14px; font-weight: 600;">Tulis Ulasan</a>
              <p style="color: #777777; font-size: 14px; font-weight: 400; margin: 0 0 16px 0; padding-left: 16px;">
                Terima kasih atas feedback Anda!
              </p>
            </main>
            <footer style="background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; text-align: center;">
              <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                &copy; ${new Date().getFullYear()} Foto Studio. All rights reserved.
              </p>
            </footer>
          </div>
        `,
    };

    await transporter.sendMail(mailOptions);

    console.log("Review request email sent successfully.");
  } catch (error) {
    console.error("Error sending review request email:", error);
  }
}
