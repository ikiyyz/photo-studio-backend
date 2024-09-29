import prisma from "../lib/db";
import { sendPaymentReminderEmail } from "../paymentReminder/service";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { google } from "googleapis";
import dotenv from "dotenv";
import axios from "axios";
const nodemailer = require("nodemailer");

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;
const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY as string;

if (
  !JWT_SECRET ||
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER ||
  !XENDIT_SECRET_KEY
) {
  throw new Error("Environment variables must be defined");
}

enum DiscountType {
  percentage = "percentage",
  flat = "flat",
}

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

const emailCache: Set<string> = new Set();

async function getPaymentMethodFromXendit(externalId: string): Promise<string> {
  try {
    const response = await axios.get(
      `https://api.xendit.co/v2/invoices/${externalId}`,
      {
        headers: {
          Authorization: `Basic ${Buffer.from(XENDIT_SECRET_KEY + ":").toString(
            "base64"
          )}`,
        },
      }
    );
    const paymentData = response.data;
    return paymentData.payment_channel || "Unknown";
  } catch (error) {
    console.error("Error fetching payment method from Xendit:", error);
    return "Unknown";
  }
}

async function sendBookingConfirmationEmail(email: string, bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: { include: { studio: { include: { category: true } } } },
        user: true,
        Voucher: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

    const existingConfirmation = await prisma.bookingConfirmation.findUnique({
      where: { bookingId },
    });

    if (existingConfirmation || emailCache.has(bookingId)) {
      return {
        status: "already_sent",
        bookingConfirmation: existingConfirmation,
        emailSent: false,
      };
    }

    if (booking.paymentStatus !== "completed") {
      await sendPaymentReminderEmail(bookingId);
      return {
        status: "pending_payment",
        emailSent: false,
      };
    }

    function formatCurrency(amount: number): string {
      return amount.toLocaleString("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
      });
    }

    function formatPhoneNumber(phone: string): string {
      const phoneNumber = parsePhoneNumberFromString(phone, "ID");

      if (phoneNumber && phoneNumber.isValid()) {
        return phoneNumber.formatInternational().replace(/\s+/g, "");
      } else {
        throw new Error("Invalid phone number");
      }
    }

    //const now = new Date();
    // const formattedDate: string = now.toLocaleDateString("id-ID", {
    //   day: "2-digit",
    //   month: "long",
    //   year: "numeric",
    // });
    // const formattedTime: string = now.toLocaleTimeString("id-ID", {
    //   hour: "2-digit",
    //   minute: "2-digit",
    // });

    const { schedule, user } = booking;
    const { studio } = schedule;

    const originalPrice = studio.pricePerSession || 0;

    const discount = booking.discountApplied || 0;
    const discountAppliedPrice = discount
      ? originalPrice - discount
      : originalPrice;

    const extraPeopleCharge =
      (booking.extraPeople || 0) * (studio.extraPersonCharge || 0);

    const printPhotoCharge =
      (booking.printPhoto || 0) * (studio.printCost || 0);

    const finalPrice =
      discountAppliedPrice + extraPeopleCharge + printPhotoCharge;

    let description = `Pembayaran: ${studio.name} (${studio.category.name})`;

    if (booking.extraPeople) {
      const extraPeopleCharge = studio.extraPersonCharge ?? 0;
      description += `
            | Tambahan Orang: ${booking.extraPeople} x ${formatCurrency(
        extraPeopleCharge
      )} = $ ${formatCurrency(printPhotoCharge)}${formatCurrency(
        booking.extraPeople * extraPeopleCharge
      )}
          `;
    }

    if (booking.printPhoto) {
      const printPhotoCharge = studio.printCost ?? 0;
      description += `
            | Tambahan Cetak Foto: ${booking.printPhoto} paket (${
        studio.inclusions
      }) x ${formatCurrency(printPhotoCharge)} = ${formatCurrency(
        booking.printPhoto * printPhotoCharge
      )}
          `;
    }

    if (booking.voucherId && discountAppliedPrice) {
      const voucher = await prisma.voucher.findUnique({
        where: { id: booking.voucherId },
      });

      if (!voucher) {
        throw new Error("Voucher tidak ditemukan.");
      }

      let discountAmount: number;

      if (voucher.discountType === DiscountType.percentage) {
        discountAmount = (originalPrice * voucher.discountValue) / 100;
        description += `
            | Diskon ${voucher.code}: ${
          voucher.discountValue
        }% = ${formatCurrency(discountAmount)}
          `;
      } else if (voucher.discountType === DiscountType.flat) {
        discountAmount = voucher.discountValue;
        description += `
            | Diskon ${voucher.code}: Flat ${formatCurrency(discountAmount)} 
          `;
      } else {
        throw new Error("Tipe diskon tidak valid");
      }
    }

    let paymentChannel = "Unknown";
    if (booking.externalId) {
      paymentChannel = await getPaymentMethodFromXendit(booking.externalId);
    }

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
      subject: "Konfirmasi Booking Photo Studio",
      html: `
              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px">
                <tbody>
                  <tr style="border-collapse:collapse">
                    <td valign="top" align="center" style="padding:0;Margin:0;width:600px">
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-bottom:5px;padding-right:5px;padding-left:20px;padding-top:25px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif,'Open Sans';line-height:36px;color:#333333;font-size:24px">
                                <font style="vertical-align: inherit;">
                                  <font style="vertical-align: inherit;">Terima kasih atas pembayaran Anda</font>
                                </font>
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-right:5px;padding-left:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#333333;font-size:14px">
                                <font style="vertical-align: inherit;">
                                  <font style="vertical-align: inherit;">Hai, ${
                                    user.name
                                  }! kami telah menerima pembayaran Anda untuk pesanan ini. Photo Studio telah mengetahui dan pesanan Anda akan segera diproses.</font>
                                </font>
                              </p>
                            </td>
                          </tr>
                        </tbody>
                      </table><br><br>
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:24px;color:#333333;font-size:16px">
                                <font style="vertical-align: inherit;">
                                  <font style="vertical-align: inherit;">Informasi Pelanggan</font>
                                </font>
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px;padding-right:20px">
                              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;background-color:#fcfcfc;border:1px solid #f2f2f2" role="presentation">
                                <tbody>
                                  <tr style="border-collapse:collapse">
                                    <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                      <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#333333;font-size:14px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">Dibayar oleh</font>
                                        </font>
                                      </p>
                                    </td>
                                  </tr>
                                  <tr border="0" style="border-collapse:collapse">
                                    <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                      <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#3d3d3d;font-size:12px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">Nama: ${
                                            user.name
                                          } </font>
                                        </font>
                                      </p>
                                      <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#777777;font-size:12px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">Nomor Handphone: ${formatPhoneNumber(
                                            user.phoneNumber
                                          )} </font>
                                        </font>
                                      </p>
                                    </td>
                                  </tr>
                                  <tr style="border-collapse:collapse">
                                    <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                      <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#333333;font-size:14px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">Informasi Pembayaran</font>
                                        </font>
                                      </p>
                                    </td>
                                  </tr>
                                  <tr border="0" style="border-collapse:collapse">
                                    <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                      <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#3d3d3d;font-size:12px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">${paymentChannel}</font>
                                        </font>
                                      </p>
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:24px;color:#3d3d3d;font-size:16px">
                                <font style="vertical-align: inherit;">
                                  <font style="vertical-align: inherit;">Ringkasan Pesanan</font>
                                </font>
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#777777;font-size:14px">
                                <font style="vertical-align: inherit;">
                                  <font style="vertical-align: inherit;">ID Referensi #${
                                    booking.id
                                  } </font>
                                </font><wbr>
                                <font style="vertical-align: inherit;">
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td bgcolor="#ffffff" align="left" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-left:20px;padding-right:20px">
                              <table style="border-collapse:collapse;border-spacing:0px;width:100%" cellspacing="5" cellpadding="10" border="0" role="presentation">
                                <tbody>
                                  <tr style="border-collapse:collapse;border-bottom:1px solid #ddd">
                                    <td style="padding:0;Margin:0;padding-top:15px;padding-bottom:15px;vertical-align:top">
                                      <div style="padding-bottom:5px;color:#3d3d3d;font-size:14px;line-height:16px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">
                                            ${description} </font>
                                        </font><wbr>
                                        <font style="vertical-align: inherit;">
                                        </font>
                                      </div>
                                      <div style="font-weight:400;font-size:12px;line-height:18px">
                                        <font style="vertical-align: inherit;">
                                          <font style="vertical-align: inherit;">
                                            ${
                                              formatCurrency(finalPrice) ||
                                              "Unknown Price"
                                            }
                                          </font>
                                        </font>
                                      </div>
                                    </td>
                                    <td width="28%" style="padding:0;Margin:0;padding-top:15px;padding-bottom:15px;vertical-align:top;font-weight:400;font-size:14px;line-height:19px" align="right">
                                      <font style="vertical-align: inherit;">
                                        <font style="vertical-align: inherit;">${
                                          formatCurrency(finalPrice) ||
                                          "Unknown Price"
                                        }</font>
                                      </font>
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <table width="100%" cellspacing="0" cellpadding="0" align="center" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td align="center" width="35%" style="padding:0;Margin:0"></td>
                            <td align="center" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-left:20px;padding-right:20px">
                              <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                                <tbody>
                                  <tr style="border-collapse:collapse">
                                    <td align="left" style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;font-weight:400;font-size:14px;line-height:21px">
                                      <font style="vertical-align: inherit;">
                                        <font style="vertical-align: inherit;">Total</font>
                                      </font>
                                    </td>
                                    <td style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;text-align:right;font-weight:700;font-size:20px;line-height:30px">
                                      <font style="vertical-align: inherit;">
                                        <font style="vertical-align: inherit;">${
                                          formatCurrency(finalPrice) ||
                                          "Unknown Price"
                                        }</font>
                                      </font>
                                    </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td align="left" style="Margin:0;padding-left:20px;padding-right:20px;padding-top:30px;padding-bottom:30px">
                              <hr style="Margin:0;height:1px;border-width:0;color:gray;background-color:#ebebeb">
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td align="center" style="Margin:0;padding-top:10px;padding-bottom:20px;padding-left:20px;padding-right:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#333333;font-size:13px">
                                Terima kasih atas pembayaran Anda! Siapkan senyum terbaik untuk tanggal booking. Hubungi kami jika ada pertanyaan.
                              </p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td align="center" style="Margin:0;padding-top:10px;padding-bottom:20px;padding-left:20px;padding-right:20px">
                              <footer style="background-color: #f9fafb; padding: 20px; border-radius: 0 0 8px 8px; text-align: center;">
                                <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                                  &copy; ${new Date().getFullYear()} Photo Studio. All rights reserved.
                                </p>
                              </footer>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
      `,
    };

    await transporter.sendMail(mailOptions);

    emailCache.add(bookingId);

    const newConfirmation = await prisma.bookingConfirmation.create({
      data: {
        bookingId: booking.id,
        sentAt: new Date(),
      },
    });

    return {
      status: "sent",
      bookingConfirmation: newConfirmation,
      emailSent: true,
    };
  } catch (error) {
    console.error("Error sending booking confirmation email:", error);
    return {
      status: "error",
      emailSent: false,
    };
  }
}

export { sendBookingConfirmationEmail };
