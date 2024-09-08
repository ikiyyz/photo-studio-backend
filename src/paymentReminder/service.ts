import { google } from "googleapis";
import dotenv from "dotenv";
import axios from "axios";
import prisma from "../lib/db";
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

    const now = new Date();

    const formattedDate: string = now.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const formattedTime: string = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const { schedule, user } = booking;
    const { studio } = schedule;

    // Calculate the original price
    const originalPrice = studio.pricePerSession || 0;

    // Calculate the discount
    const discount = booking.discountApplied || 0;
    const discountAppliedPrice = discount
      ? originalPrice - discount
      : originalPrice;

    // Calculate extra people charge
    const extraPeopleCharge =
      (booking.extraPeople || 0) * (studio.extraPersonCharge || 0);

    // Calculate print photo charge
    const printPhotoCharge =
      (booking.printPhoto || 0) * (studio.printCost || 0);

    // Calculate final price
    const finalPrice =
      discountAppliedPrice + extraPeopleCharge + printPhotoCharge;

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
          <div style="width:100%;font-family:arial,'helvetica neue',helvetica,sans-serif;padding:0;Margin:0">
            <div style="background-color:#ffffff">
              <table style="border-collapse:collapse;border-spacing:0px;padding:0;Margin:0;width:100%;height:100%;background-repeat:repeat;background-position:center top;background-color:#ffffff" width="100%" cellspacing="0" cellpadding="0">
                <tbody>
                  <tr style="border-collapse:collapse">
                    <td valign="top" style="padding:0;Margin:0">
                      <table class="m_-675733801607683324es-header" cellspacing="0" cellpadding="0" align="center" role="modules-container" style="border-collapse:collapse;border-spacing:0px;table-layout:fixed!important;width:100%;background-color:transparent;background-repeat:repeat;background-position:center top">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td style="padding:0;Margin:0;background-color:transparent" bgcolor="transparent" align="center">
                              <!-- Gaya baru diterapkan di sini -->
                              <div style="max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 4px 8px rgba(0, 0, 0, 0.1); font-family: Arial, sans-serif;">
                                <h1 style="font-size: 28px; font-weight: bold; color: #1f2937; text-align: center; margin-top: 0;">Photo Studio</h1>
                                <main style="padding: 20px;">
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table>
              </td>
              </tr>
              </tbody>
              </table>
              </td>
              </tr>
              </tbody>
              </table>
              <table class="m_-675733801607683324es-content" cellspacing="0" cellpadding="0" align="center" role="modules-container" style="border-collapse:collapse;border-spacing:0px;table-layout:fixed!important;width:100%">
                <tbody>
                  <tr style="border-collapse:collapse">
                    <td style="padding:0;Margin:0;background-color:transparent" bgcolor="transparent" align="center">
                      <table class="m_-675733801607683324es-content-body" style="border-collapse:collapse;border-spacing:0px;background-color:#ffffff;border:1px solid #ebebeb;width:600px" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center">
                        <tbody>
                          <tr style="border-collapse:collapse">
                            <td align="left" style="padding:0;Margin:0">
                              <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px">
                                <tbody>
                                  <tr style="border-collapse:collapse">
                                    <td valign="top" align="center" style="padding:0;Margin:0;width:600px">
                                      <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                                        <tbody>
                                          <tr style="border-collapse:collapse">
                                            <td class="m_-675733801607683324es-m-p0l" bgcolor="#ffffff" align="center" style="Margin:0;padding-bottom:5px;padding-right:5px;padding-top:10px;padding-left:20px">
                                              <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:21px;color:#3d3d3d;font-size:14px;font-weight:400">Hai, ${
                                                user.name
                                              }! pesanan untuk Photo Studio pada ${formattedDate} ${formattedTime} telah berhasil dibuat. Namun, pembayaran Anda saat ini masih pending. Segera selesaikan pembayaran agar studio dapat disiapkan tepat waktu sesuai jadwal yang diinginkan. Terima kasih!</p>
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
                                                formatCurrency(finalPrice) ||
                                                "Unknown Price"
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
                                            <td class="m_-675733801607683324es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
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
                                                        Payment for booking - ${
                                                          schedule.studio.name
                                                        } (${
        schedule.studio.category.name
      }) * 1
                                                      </div>
                                                      <div style="font-weight:400;font-size:12px;line-height:18px">
                                                        ${
                                                          formatCurrency(
                                                            finalPrice
                                                          ) || "Unknown Price"
                                                        }
                                                      </div>
                                                    </td>
                                                    <td width="28%" style="padding:0;Margin:0;padding-top:15px;padding-bottom:15px;vertical-align:top;font-weight:400;font-size:14px;line-height:19px" align="right"> ${
                                                      formatCurrency(
                                                        finalPrice
                                                      ) || "Unknown Price"
                                                    }</td>
                                                  </tr>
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
                                                        formatCurrency(
                                                          finalPrice
                                                        ) || "Unknown Price"
                                                      }</td>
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
                                              <td class="m_-675733801607683324es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px">
                                                <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:24px;color:#333333;font-size:16px">Informasi Pelanggan</p>
                                              </td>
                                            </tr>
                                            <tr style="border-collapse:collapse">
                                              <td class="m_-675733801607683324es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:10px;padding-left:20px;padding-right:20px">
                                                <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px;background-color:#fcfcfc;border:1px solid #f2f2f2" role="presentation">
                                                  <tbody>
                                                    <tr border="0" style="border-collapse:collapse">
                                                      <td align="left" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:15px;padding-right:15px">
                                                        <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#3d3d3d;font-size:12px">Nama: ${
                                                          user.name
                                                        }</p>
                                                        <p style="Margin:0;padding-top:5px;padding-bottom:5px;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#777777;font-size:12px">Nomor Handphone: $//{
                                                          user.phoneNumber
                                                        }</p>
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
                                              <td align="center" style="Margin:0;padding-top:10px;padding-bottom:10px;padding-left:20px;padding-right:20px">
                                                <p style="Margin:0;font-family:helvetica,'helvetica neue',arial,verdana,sans-serif;line-height:18px;color:#333333;font-size:13px">Pastikan untuk menyelesaikan pembayaran sebelum tanggal booking untuk menghindari pembatalan. Jika Anda memiliki pertanyaan atau membutuhkan informasi lebih lanjut, jangan ragu untuk menghubungi kami.</p>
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
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </td>
                  </tr>
                </tbody>
              </table><span class="im">
                <table class="m_-675733801607683324es-footer" cellspacing="0" cellpadding="0" align="center" role="modules-container" style="border-collapse:collapse;border-spacing:0px;table-layout:fixed!important;width:100%;background-color:transparent;background-repeat:repeat;background-position:center top">
                  <tbody>
                    <tr style="border-collapse:collapse">
                      <td align="center" style="padding:0;Margin:0">
                        <table class="m_-675733801607683324es-footer-body" style="border-collapse:collapse;border-spacing:0px;background-color:#ffffff;width:600px" cellspacing="0" cellpadding="0" bgcolor="#ffffff" align="center">
                          <tbody>
                            <tr style="border-collapse:collapse">
                              <td style="padding:0;Margin:0;background-color:#ffffff" bgcolor="#ffffff" align="left">
                                <table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;border-spacing:0px">
                                  <tbody>
                                    <tr style="border-collapse:collapse">
                                      <td valign="top" align="center" style="padding:0;Margin:0;width:600px">
                                        <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px">
                                          <tbody>
                                          </tbody>
                                        </table>
                                      </td>
                                    </tr>
                                  </tbody>
                                </table>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </span></td>
              </tr>
              </tbody>
              </table>
            </div>
          </div>
          <div class="WhmR8e" data-hash="0"></div>
          </div>
          </div>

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
