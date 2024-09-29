import prisma from "../lib/db";
import { google } from "googleapis";
const nodemailer = require("nodemailer");

const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REDIRECT_URI = process.env.REDIRECT_URI as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;
const EMAIL_USER = process.env.EMAIL_USER as string;

if (
  !CLIENT_ID ||
  !CLIENT_SECRET ||
  !REDIRECT_URI ||
  !REFRESH_TOKEN ||
  !EMAIL_USER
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

interface User {
  name: string;
}

function formatCurrency(amount: number): string {
  return amount.toLocaleString("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  });
}

async function sendFailureNotificationEmail(
  email: string,
  bookingId: string,
  user: User
) {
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

    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        schedule: {
          include: {
            studio: {
              include: {
                category: true,
              },
            },
          },
        },
        user: true,
        Voucher: true,
      },
    });

    if (!booking) {
      throw new Error("Booking not found");
    }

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

    const mailOptions = {
      from: EMAIL_USER,
      to: email,
      subject: "Pemesanan Anda Telah Kedaluwarsa",
      html: `
          <div style="border-collapse:collapse;border-spacing:0px;background-color:#f9fafb;padding:20px;border-radius:8px;box-shadow:0 4px 8px rgba(0, 0, 0, 0.1);max-width:600px;margin:0 auto;">
            <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
              <tbody>
                <tr style="border-collapse:collapse;">
                  <td valign="top" align="left" style="padding:0;Margin:0;width:600px;">
                    <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                      <tbody>
                        <tr style="border-collapse:collapse;">
                          <td bgcolor="#ffffff" align="left" style="padding:25px 20px 5px;">
                            <p style="Margin:0;font-family:Arial, sans-serif;line-height:36px;color:#333333;font-size:24px;text-align:left;">
                              Sesi Pemesanan Kedaluwarsa
                            </p>
                          </td>
                        </tr>
                        <tr style="border-collapse:collapse;">
                          <td bgcolor="#ffffff" align="left" style="padding:5px 20px;">
                            <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#3d3d3d;font-size:14px;text-align:left;margin-bottom:20px;">
                              Hai, ${user.name}!<br>
                              Kami ingin menginformasikan bahwa masa pembayaran untuk booking Anda telah berakhir. Dengan demikian, booking Anda tidak lagi aktif dan telah dibatalkan oleh sistem.
                            </p>
                            <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                              <tbody>
                                <tr style="border-collapse:collapse;">
                                  <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:5px;">
                                    <p style="Margin:0;font-family:Arial, sans-serif;line-height:24px;color:#3d3d3d;font-size:16px;text-align:left;">
                                      Ringkasan Pesanan
                                    </p>
                                  </td>
                                </tr>
                                <tr style="border-collapse:collapse;">
                                  <td class="m_3324423319506138256es-m-p0" align="left" style="padding:0;Margin:0;padding-bottom:5px;">
                                    <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#777777;font-size:14px;text-align:left;">
                                      ID Referensi #${booking.id}
                                    </p>
                                  </td>
                                </tr>
                                <tr style="border-collapse:collapse;">
                                  <td bgcolor="#ffffff" align="left" style="padding-top:5px;padding-bottom:5px;">
                                    <table style="border-collapse:collapse;border-spacing:0px;width:100%;" cellspacing="5" cellpadding="10" border="0" role="presentation">
                                      <tbody>
                                        <tr style="border-collapse:collapse;border-bottom:1px solid #ddd;">
                                          <td style="padding:0;Margin:0;padding-top:10px;padding-bottom:10px;vertical-align:top;text-align:left;">
                                            <div style="padding-bottom:5px;color:#3d3d3d;font-size:14px;line-height:16px;">
                                              ${description}
                                            </div>
                                            <div style="font-weight:400;font-size:12px;line-height:18px;">
                                              ${
                                                formatCurrency(finalPrice) ||
                                                "Unknown Price"
                                              }
                                            </div>
                                          </td>
                                          <td width="28%" style="padding:0;Margin:0;padding-top:10px;padding-bottom:10px;vertical-align:top;font-weight:400;font-size:14px;line-height:19px;text-align:right;" align="right">
                                            ${
                                              formatCurrency(finalPrice) ||
                                              "Unknown Price"
                                            }
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </td>
                                </tr>
                              </tbody>
                            </table>

                            <table width="100%" cellspacing="0" cellpadding="0" align="center" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                              <tbody>
                                <tr style="border-collapse:collapse;">
                                  <td align="center" style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;">
                                    <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                                      <tbody>
                                        <tr style="border-collapse:collapse;">
                                          <td align="center" style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;font-weight:400;font-size:14px;line-height:21px;">
                                            <p style="Margin:0;font-family:Arial, sans-serif;line-height:21px;color:#3d3d3d;font-size:14px;text-align:center;">
                                              Total
                                            </p>
                                          </td>
                                          <td style="padding:0;Margin:0;padding-top:5px;padding-bottom:5px;text-align:right;font-weight:700;font-size:20px;line-height:30px;">
                                            ${
                                              formatCurrency(finalPrice) ||
                                              "Unknown Price"
                                            }
                                          </td>
                                        </tr>
                                      </tbody>
                                    </table>
                                  </td>
                                </tr>
                              </tbody>
                            </table>
                            
                            <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border-collapse:collapse;border-spacing:0px;">
                              <tbody>
                                <tr style="border-collapse:collapse;">
                                  <td align="left" style="padding:0;Margin:0;padding-top:30px;padding-bottom:15px;">
                                    <hr style="Margin:0;height:1px;border-width:0;color:gray;background-color:#ebebeb;">
                                  </td>
                                </tr>
                                <tr style="border-collapse:collapse;">
                                  <td align="center" style="Margin:0;padding-top:10px;padding-bottom:20px;">
                                    <p style="Margin:0;font-family:Arial, sans-serif;line-height:18px;color:#333333;font-size:13px;text-align:center;">
                                      Terima kasih atas perhatian Anda. Pemesanan Anda telah kedaluwarsa. Silakan buat pemesanan baru jika Anda masih tertarik. Hubungi kami jika ada pertanyaan.
                                    </p>
                                  </td>
                                </tr>
                                <tr style="border-collapse:collapse;">
                                  <td align="center" style="Margin:0;padding-top:10px;padding-bottom:20px;">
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
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

      `,
    };

    await transporter.sendMail(mailOptions);

    return {
      status: "sent",
      emailSent: true,
    };
  } catch (error) {
    console.error("Error sending failure notification email:", error);
    return {
      status: "error",
      emailSent: false,
    };
  }
}

export { sendFailureNotificationEmail };
