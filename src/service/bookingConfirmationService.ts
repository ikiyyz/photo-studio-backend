import nodemailer from "nodemailer";
require("dotenv").config();

const transporter = nodemailer.createTransport({
  host: "sandbox.smtp.mailtrap.io",
  port: 2525,
  secure: false,
  auth: {
    user: process.env.MAILTRAP_USER,
    pass: process.env.MAILTRAP_PASS,
  },
});

export async function sendBookingConfirmationEmail(
  email: string,
  bookingId: string
) {
  try {
    const info = await transporter.sendMail({
      from: `"Foto Studio" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: "Konfirmasi Booking Foto Studio",
      html: `
        <p>Halo!</p>
        <p>Terima kasih telah melakukan booking di Foto Studio.</p>
        <p>Booking ID: ${bookingId}</p>
        <p>Informasi tambahan jika ada.</p>
        <p>Terima kasih!</p>
      `,
    });

    console.log("Email sent: ", info.messageId);
    return info;
  } catch (error) {
    console.error("Error sending email:", error);

    throw new Error("Error sending email");
  }
}
