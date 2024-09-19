import { google } from "googleapis";
import dotenv from "dotenv";
import axios from "axios";
import prisma from "../lib/db";
import { parsePhoneNumberFromString } from "libphonenumber-js";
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

const oAuth2Client = new google.auth.OAuth2(
  CLIENT_ID,
  CLIENT_SECRET,
  REDIRECT_URI
);
oAuth2Client.setCredentials({ refresh_token: REFRESH_TOKEN });

const emailCache: Set<string> = new Set();

async function getInvoiceAndPaymentData(
  externalId: string
): Promise<{ paymentChannel: string; invoiceUrl: string }> {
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
    const paymentChannel = paymentData.payment_channel || "Unknown";
    const invoiceUrl = paymentData.invoice_url || "#";

    return { paymentChannel, invoiceUrl };
  } catch (error) {
    console.error(
      "Error fetching invoice and payment data from Xendit:",
      error
    );
    return { paymentChannel: "Unknown", invoiceUrl: "#" };
  }
}

async function sendPaymentReminderEmail(bookingId: string) {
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

    const existingReminder = await prisma.paymentReminder.findUnique({
      where: { bookingId },
    });

    if (existingReminder || emailCache.has(bookingId)) {
      return {
        status: "already_sent",
        paymentReminder: existingReminder,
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

    const now = new Date();
    const expirationDate = new Date(now);
    expirationDate.setHours(now.getHours() + 24);

    const formattedDate: string = expirationDate.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const formattedTime: string = expirationDate.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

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

    const styles = `
      <style>
        .description-item {
          margin: 10px 0;
        }
        .description-label {
          font-weight: bold;
        }
        @media (max-width: 600px) {
          .description-item {
            margin: 15px 0;
          }
        }
      </style>
      `;

    let description = `
      ${styles}
      <div class="booking-description" role="region" aria-label="Detail Pemesanan">
        <p class="description-item">
          <span class="description-label">Studio:</span> ${studio.name}<br>
          <span class="description-label">Kategori:</span> ${studio.category.name}
        </p>
      `;

    if (booking.extraPeople) {
      const extraPeopleCharge = studio.extraPersonCharge ?? 0;
      description += `
        <p class="description-item" aria-label="Informasi Tambahan Orang">
          <span class="description-label">Tambahan Orang:</span> ${
            booking.extraPeople
          }<br>
          <span class="description-label">Biaya per Orang:</span> ${formatCurrency(
            extraPeopleCharge
          )}<br>
          <span class="description-label">Total Biaya Tambahan:</span> ${formatCurrency(
            booking.extraPeople * extraPeopleCharge
          )}
        </p>
        `;
    }

    if (booking.printPhoto) {
      const printPhotoCharge = studio.printCost ?? 0;
      description += `
        <p class="description-item" aria-label="Informasi Cetak Foto">
          <span class="description-label">Cetak Foto:</span> ${
            booking.printPhoto
          } paket<br>
          <span class="description-label">Isi Paket:</span> ${
            studio.inclusions
          }<br>
          <span class="description-label">Biaya per Paket:</span> ${formatCurrency(
            printPhotoCharge
          )}<br>
          <span class="description-label">Total Biaya Cetak:</span> ${formatCurrency(
            booking.printPhoto * printPhotoCharge
          )}
        </p>
        `;
    }

    if (booking.voucherId && discountAppliedPrice) {
      const voucher = await prisma.voucher.findUnique({
        where: { id: booking.voucherId },
      });

      if (voucher) {
        const discountAmount = (finalPrice * voucher.discount) / 100;
        description += `
          <p class="description-item" aria-label="Informasi Voucher">
            <span class="description-label">Voucher:</span> ${voucher.code}<br>
            <span class="description-label">Diskon:</span> ${
              voucher.discount
            }%<br>
            <span class="description-label">Penghematan:</span> ${formatCurrency(
              discountAmount
            )}
          </p>
          `;
      }
    }

    description += `
      </div>
      `;

    let paymentChannel = "Unknown";
    let invoiceUrl = "#";

    if (booking.externalId) {
      const invoiceData = await getInvoiceAndPaymentData(booking.externalId);
      paymentChannel = invoiceData.paymentChannel;
      invoiceUrl = invoiceData.invoiceUrl;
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
      to: user.email,
      subject: "Konfirmasi Pembayaran Photo Studio",
      html: `
            <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px">
              <tbody>
                <tr style="border-collapse:collapse">
                  <td valign="top" align="center" style="padding:0;Margin:0;width:600px">
                    <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                      <tbody>
                        <tr style="border-collapse:collapse">
                          <td class="m_-6091996035279814832es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-bottom:5px;padding-right:5px;padding-top:10px;padding-left:20px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#3d3d3d;font-size:14px;font-weight:400">Hai, ${
                              user.name
                            }! Kami telah menerima pesanan Anda untuk Photo Studio pada ${formattedDate} ${formattedTime}. Pembayaran saat ini masih pending. Mohon segera selesaikan agar studio siap sesuai jadwal. Terima kasih.</p>
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#3d3d3d;font-size:14px;font-weight:400"><br></p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td class="m_-675733801607683324es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-bottom:5px;padding-right:5px;padding-left:20px;padding-top:25px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:16px;color:#333333;font-size:14px">Jumlah yang Harus Dibayar</p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td class="m_-675733801607683324es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-right:5px;padding-left:20px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:54px;color:#333333;font-size:40px;font-weight:400"> ${
                              formatCurrency(finalPrice) || "Unknown Price"
                            }</p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td class="m_-675733801607683324es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-right:5px;padding-left:20px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#e84855;font-size:12px;font-weight:700">Jatuh Tempo pada ${formattedDate} ${formattedTime}</p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td align="center" style="Margin:0;padding-top:15px;padding-bottom:15px;padding-left:15px;padding-right:15px"><span class="m_-675733801607683324es-button-border" style="border-style:solid;border-color:#ff0000;background:#4375ff;border-width:0px;display:inline-block;border-radius:4px;width:auto"><a href="${invoiceUrl}" class="m_-675733801607683324es-button" style="text-decoration:none;padding-left:15px;padding-right:15px;color:#ffffff;font-size:14px;border-style:solid;border-color:#4375ff;border-width:10px;display:inline-block;background:#4375ff;border-radius:4px;font-family:roboto,'helvetica neue',helvetica,arial,sans-serif;font-weight:700;font-style:normal;line-height:19px;width:auto;text-align:center" alt="Pay Now" target="_blank" data-saferedirecturl="https://www.google.com/url?q=https://dev.xen.to/lMhSkcdU&amp;source=gmail&amp;ust=1724487130099000&amp;usg=AOvVaw1G6K1gQyZ6REQzydcJUqGQ">Bayar Sekarang</a></span></td>
                        </tr>
                      </tbody>
                    </table>
                    <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                      <tbody>
                        <tr style="border-collapse:collapse">
                          <td class="m_-6091996035279814832es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:24px;color:#3d3d3d;font-size:16px">Ringkasan Pesanan</p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td class="m_-675733801607683324es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                            <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#777777;font-size:14px">ID Referensi&nbsp#${
                              booking.id
                            }</p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse">
                          <td bgcolor="#ffffff" align="left" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-left:20px;padding-right:20px">
                            <table style="border-collapse:collapse;border-spacing:0px;width:100%" cellspacing="5" cellpadding="10" border="0" role="presentation">
                              <tbody>
                                <tr style="border-collapse:collapse;border-bottom:1px solid #ddd">
                                  <td style="padding:0;Margin:0;padding-top:15px;padding-bottom:15px;vertical-align:top">
                                    <div style="padding-bottom:5px;color:#3d3d3d;font-size:14px;line-height:16px">
                                      ${description}
                                    </div>
                                    <div style="font-weight:400;font-size:12px;line-height:18px">
                                      ${
                                        formatCurrency(finalPrice) ||
                                        "Unknown Price"
                                      }
                                    </div>
                                  </td>
                                  <td width="28%" style="padding:0;Margin:0;padding-top:15px;padding-bottom:15px;vertical-align:top;font-weight:400;font-size:14px;line-height:19px" align="right"> ${
                                    formatCurrency(finalPrice) ||
                                    "Unknown Price"
                                  } </td>
                              </tbody>
                            </table>
                          </td>
                        </tr>
                      </tbody>
                    </table><span class="im">
                      <table width="100%" cellspacing="0" cellpadding="0" align="center" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td align="center" width="35%" style="padding:0;Margin:0"></td>
                            <td align="center" style="Margin:0;padding-top:5px;padding-bottom:5px;padding-left:20px;padding-right:20px">
                              <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                                <tbody>
                                  <tr style="border-collapse:collapse">
                                    <td align="left" style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;font-weight:400;font-size:14px;line-height:21px">Total</td>
                                    <td style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;text-align:right;font-weight:700;font-size:20px;line-height:30px"> ${
                                      formatCurrency(finalPrice) ||
                                      "Unknown Price"
                                    } </td>
                                  </tr>
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                        </tbody>
                      </table>
                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td class="m_-6091996035279814832es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:24px;color:#333333;font-size:16px">Informasi Pelanggan</p>
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td class="m_-6091996035279814832es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px;padding-right:20px">
                              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;background-color:#fcfcfc;border:1px solid #f2f2f2" role="presentation">
                                <tbody>
                                  <tr border="0" style="border-collapse:collapse">
                                    <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                      <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#3d3d3d;font-size:12px">Nama: ${
                                        user.name
                                      }</p>
                                      <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#777777;font-size:12px">Nomor Handphone: ${formatPhoneNumber(
                                        user.phoneNumber
                                      )}</p>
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
                            <td align="left" style="Margin:0;padding-left:20px;padding-right:20px;padding-top:30px;padding-bottom:30px">
                              <hr style="Margin:0;height:1px;border-width:0;color:gray;background-color:#ebebeb">
                            </td>
                          </tr>
                          <tr style="border-collapse:collapse">
                            <td align="center" style="Margin:0;padding-top:10px;padding-bottom:20px;padding-left:20px;padding-right:20px">
                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#333333;font-size:13px">
                                Selesaikan pembayaran sebelum tanggal booking untuk menghindari pembatalan. Hubungi kami jika ada pertanyaan.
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

    const emailInfo = await transporter.sendMail(mailOptions);

    emailCache.add(bookingId);

    await prisma.paymentReminder.create({
      data: {
        bookingId,
        sentAt: new Date(),
      },
    });

    return {
      status: "success",
      paymentReminder: null,
      emailSent: true,
      emailInfo,
    };
  } catch (error) {
    console.error("Error sending payment reminder email:", error);
    throw error;
  }
}

export { sendPaymentReminderEmail };
