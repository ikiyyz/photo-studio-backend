import prisma from "../lib/db";
import { Voucher } from "@prisma/client";
import jwt, { JwtPayload } from "jsonwebtoken";
import axios from "axios";
import { scheduleJob as nodeScheduleJob } from "node-schedule";
import { sendBookingConfirmationEmail } from "../bookingConfirmation/service";
import { sendReviewRequestEmail } from "../review/service";
import { sendPaymentReminderEmail } from "../paymentReminder/service";
import { sendFailureNotificationEmail } from "../notification/paymentExpired";

const JWT_SECRET = process.env.JWT_SECRET as string;
const XENDIT_SECRET_KEY = process.env.XENDIT_SECRET_KEY as string;
const CLIENT_ID = process.env.CLIENT_ID as string;
const CLIENT_SECRET = process.env.CLIENT_SECRET as string;
const REFRESH_TOKEN = process.env.REFRESH_TOKEN as string;

if (
  !JWT_SECRET ||
  !XENDIT_SECRET_KEY ||
  !REFRESH_TOKEN ||
  !CLIENT_ID ||
  !CLIENT_SECRET
) {
  throw new Error("Environment variables must be defined");
}

enum PaymentStatus {
  pending = "pending",
  completed = "completed",
  failed = "failed",
}

enum DiscountType {
  percentage = "percentage",
  flat = "flat",
}

const checkRefreshTokenValidity = async (): Promise<boolean> => {
  try {
    const response = await axios.post(
      "https://oauth2.googleapis.com/token",
      new URLSearchParams({
        client_id: process.env.CLIENT_ID as string,
        client_secret: process.env.CLIENT_SECRET as string,
        refresh_token: REFRESH_TOKEN,
        grant_type: "refresh_token",
      }),
      {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
      }
    );
    return response.status === 200;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Refresh token check failed:",
        error.response?.data || error.message
      );
    } else {
      console.error("Refresh token check failed:", error);
    }
    return false;
  }
};

const createInvoice = async (data: {
  external_id: string;
  description: string;
  amount: number;
  success_redirect_url: string;
  failure_redirect_url: string;
  user: {
    name: string;
    phoneNumber: string;
    email: string;
  };
}) => {
  try {
    const response = await axios.post(
      "https://api.xendit.co/v2/invoices",
      {
        external_id: data.external_id,
        amount: data.amount,
        currency: "IDR",
        success_redirect_url: data.success_redirect_url,
        failure_redirect_url: data.failure_redirect_url,
        customer: {
          given_names: data.user.name,
          email: data.user.email,
          mobile_number: data.user.phoneNumber,
        },
        customer_notification_preference: {
          invoice_paid: [],
        },
        items: [
          {
            name: data.description,
            price: data.amount,
            quantity: 1,
          },
        ],
      },
      {
        headers: {
          Authorization: `Basic ${Buffer.from(`${XENDIT_SECRET_KEY}:`).toString(
            "base64"
          )}`,
          "Content-Type": "application/json",
        },
      }
    );
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error(
        "Error creating Xendit invoice:",
        error.response ? error.response.data : error.message
      );
    } else if (error instanceof Error) {
      console.error("Error creating Xendit invoice:", error.message);
    } else {
      console.error("Unknown error creating Xendit invoice");
    }
    throw new Error("Error creating Xendit invoice");
  }
};

// overload menjadwalkan job
function scheduleJob(date: Date, job: () => Promise<void>): void;

function scheduleJob(date: Date, job: () => Promise<void>): void {
  const now = new Date();
  if (date <= now) {
    console.warn("Tanggal sudah lewat. Job tidak dijadwalkan.");
    return;
  }

  nodeScheduleJob(date, async () => {
    try {
      await job();
    } catch (error) {
      console.error("Error executing scheduled job:", error);
    }
  });
}

export async function createBooking(
  token: string,
  data: {
    scheduleId: string;
    numberOfPeople: number;
    date: string;
    theme: string;
    voucherId?: string;
    extraPeople?: number;
    printPhoto?: number;
  }
) {
  try {
    const isValid = await checkRefreshTokenValidity();
    if (!isValid) {
      throw new Error(
        "Refresh token kadaluarsa. Booking tidak dapat diproses."
      );
    }

    const decoded = jwt.verify(token, JWT_SECRET) as DecodedToken;
    const { userId } = decoded;

    if (!userId) {
      throw new Error("User ID tidak boleh kosong");
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new Error("User tidak ditemukan");
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id: data.scheduleId },
      include: { studio: { include: { category: true } } },
    });

    if (!schedule || !schedule.available) {
      throw new Error("Jadwal yang dipilih tidak tersedia");
    }

    const openingHour = 10;
    const closingHour = 19;

    const bookingDate = new Date(data.date);
    const bookingHour = bookingDate.getHours();

    if (bookingHour < openingHour || bookingHour >= closingHour) {
      throw new Error("Waktu booking tidak sesuai dengan jam buka studio.");
    }

    // meriksa ketersediaan studio berdasarkan kategori
    const studioCategorySlug = schedule.studio.category.slug;
    let durationMinutes: number;
    switch (studioCategorySlug) {
      case "small-studio":
        durationMinutes = 15;
        break;
      case "medium-studio":
        durationMinutes = 25;
        break;
      case "large-studio":
        durationMinutes = 45;
        break;
      default:
        throw new Error("Kategori studio tidak valid");
    }

    const proposedBookingStartTime = new Date(bookingDate);
    const bookingEndTime = new Date(
      proposedBookingStartTime.getTime() + durationMinutes * 60000
    );

    const dayStart = new Date(bookingDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(bookingDate);
    dayEnd.setHours(23, 59, 59, 999);

    const existingBookings = await prisma.booking.findMany({
      where: {
        date: {
          gte: dayStart,
          lte: dayEnd,
        },
        paymentStatus: {
          in: [PaymentStatus.completed, PaymentStatus.pending],
        },
        schedule: {
          studio: {
            category: {
              slug: studioCategorySlug,
            },
          },
        },
      },
      include: {
        schedule: true,
      },
    });

    // meriksa tumpang tindih waktu
    const isOverlapping = (
      start1: Date,
      end1: Date,
      start2: Date,
      end2: Date
    ) => {
      return (
        (start1 < end2 && end1 > start2) ||
        Math.abs(start1.getTime() - end2.getTime()) < 60000 ||
        Math.abs(end1.getTime() - start2.getTime()) < 60000
      );
    };

    for (const booking of existingBookings) {
      const existingStartTime = new Date(booking.date);
      const existingEndTime = new Date(
        existingStartTime.getTime() + durationMinutes * 60000
      );

      if (
        isOverlapping(
          proposedBookingStartTime,
          bookingEndTime,
          existingStartTime,
          existingEndTime
        )
      ) {
        throw new Error(`Waktu ini telah terisi, Silakan pilih waktu lain`);
      }
    }

    const studioCategory = schedule.studio.category.name.toLowerCase();
    let minPeople: number;
    let maxPeople: number;

    switch (studioCategory) {
      case "small studio":
        minPeople = 1;
        maxPeople = 3;
        break;
      case "medium studio":
        minPeople = 6;
        maxPeople = 8;
        break;
      case "large studio":
        minPeople = 10;
        maxPeople = 15;
        break;
      default:
        throw new Error("Kategori studio tidak valid");
    }

    if (data.numberOfPeople < minPeople) {
      throw new Error(
        `Jumlah orang minimal ${minPeople} untuk kategori ${schedule.studio.category.name}.`
      );
    }

    if (data.numberOfPeople > maxPeople) {
      throw new Error(
        `Jumlah orang maksimal ${maxPeople} untuk kategori ${schedule.studio.category.name}.`
      );
    }

    let amount = schedule.studio.pricePerSession;

    if (data.extraPeople && schedule.studio.extraPersonCharge) {
      amount += data.extraPeople * (schedule.studio.extraPersonCharge || 0);
    }

    if (data.printPhoto && schedule.studio.printCost) {
      amount += data.printPhoto * (schedule.studio.printCost || 0);
    }

    let discountApplied: number | null = null;
    let voucher: Voucher | null = null;
    let finalPrice = amount;

    // voucher
    if (data.voucherId) {
      voucher = await prisma.voucher.findUnique({
        where: { id: data.voucherId },
        include: {
          category: true,
          Booking: true,
        },
      });
      if (!voucher) {
        throw new Error(`Voucher tidak ditemukan`);
      }

      if (new Date() > voucher.expirationDate) {
        throw new Error("Voucher kedaluwarsa");
      }

      if (
        voucher.maxUsage !== null &&
        voucher.currentUsage >= voucher.maxUsage
      ) {
        throw new Error("Batas penggunaan voucher tercapai");
      }

      if (amount < voucher.minimumPurchaseAmount) {
        throw new Error(`Pembelian tidak memenuhi syarat minimum`);
      }

      if (
        voucher.categoryId &&
        schedule.studio.category.id !== voucher.categoryId
      ) {
        throw new Error(`Voucher tidak berlaku untuk kategori studio ini`);
      }

      if (voucher.discountType === DiscountType.percentage) {
        discountApplied = (amount * voucher.discountValue) / 100;
      } else if (voucher.discountType === DiscountType.flat) {
        discountApplied = voucher.discountValue;
      } else {
        throw new Error("Tipe diskon tidak valid");
      }

      discountApplied = Math.min(discountApplied, amount);
      finalPrice -= discountApplied;

      await prisma.voucher.update({
        where: { id: voucher.id },
        data: { currentUsage: { increment: 1 } },
      });
    }

    const booking = await prisma.booking.create({
      data: {
        scheduleId: data.scheduleId,
        userId: userId,
        numberOfPeople: data.numberOfPeople,
        date: new Date(data.date),
        theme: data.theme,
        paymentStatus: PaymentStatus.pending,
        extraPeople: data.extraPeople,
        printPhoto: data.printPhoto,
        voucherId: data.voucherId,
        discountApplied: discountApplied,
        finalPrice,
      },
    });

    const now = new Date();
    const bookingStartTime = new Date(data.date);
    const timeToBookingStart = bookingStartTime.getTime() - now.getTime();

    async function updateScheduleAvailability(
      scheduleId: string,
      available: boolean
    ) {
      try {
        await prisma.$transaction(async (tx) => {
          await tx.schedule.update({
            where: { id: scheduleId },
            data: { available },
          });
        });
      } catch (error) {
        console.error(`Error updating schedule ${scheduleId}:`, error);
      }
    }

    if (timeToBookingStart <= 0) {
      await updateScheduleAvailability(data.scheduleId, false);
    } else {
      const job = nodeScheduleJob(bookingStartTime, async () => {
        try {
          await prisma.$transaction(async (tx) => {
            const updatedBooking = await tx.booking.findUnique({
              where: { id: booking.id },
            });

            if (updatedBooking) {
              const isStudioAvailable = await tx.schedule.findUnique({
                where: { id: data.scheduleId },
              });

              if (!isStudioAvailable?.available) {
                return;
              }

              if (
                updatedBooking.paymentStatus === PaymentStatus.pending ||
                updatedBooking.paymentStatus === PaymentStatus.completed
              ) {
                await updateScheduleAvailability(data.scheduleId, false);
              }
            }
          });
        } catch (error) {
          console.error("Error in main job:", error);
        }
      });

      const checkTime = new Date(bookingStartTime.getTime() - 1000);
      nodeScheduleJob(checkTime, async () => {
        try {
          await prisma.$transaction(async (tx) => {
            const isStudioAvailable = await tx.schedule.findUnique({
              where: { id: data.scheduleId },
            });

            if (isStudioAvailable?.available) {
              const updatedBooking = await tx.booking.findUnique({
                where: { id: booking.id },
              });

              if (updatedBooking) {
                if (
                  updatedBooking.paymentStatus === PaymentStatus.pending ||
                  updatedBooking.paymentStatus === PaymentStatus.completed
                ) {
                  await updateScheduleAvailability(data.scheduleId, false);
                  job.cancel();
                }
              }
            }
          });
        } catch (error) {
          console.error("Error in pre-check job:", error);
        }
      });
    }

    function formatCurrency(amount: number): string {
      return amount.toLocaleString("id-ID", {
        style: "currency",
        currency: "IDR",
        minimumFractionDigits: 0,
      });
    }

    let description = `Pembayaran: ${schedule.studio.name} (${
      schedule.studio.category.name
    }) - ${formatCurrency(schedule.studio.pricePerSession)}`;

    if (data.extraPeople) {
      const extraPeopleCharge = schedule.studio.extraPersonCharge ?? 0;
      const totalExtraPersonCharge = data.extraPeople * extraPeopleCharge;
      description += ` | Tambahan ${data.extraPeople} Orang x ${formatCurrency(
        extraPeopleCharge
      )} = ${formatCurrency(totalExtraPersonCharge)}`;
    }

    if (data.printPhoto) {
      const printPhotoCharge = schedule.studio.printCost ?? 0;
      description += `
          | Tambahan Cetak Foto: ${booking.printPhoto} paket (${
        schedule.studio.inclusions
      }) x ${formatCurrency(printPhotoCharge)} = ${formatCurrency(
        data.printPhoto * printPhotoCharge
      )}
        `;
    }

    if (data.voucherId && discountApplied) {
      const voucher = await prisma.voucher.findUnique({
        where: { id: data.voucherId },
      });

      if (!voucher) {
        throw new Error("Voucher tidak valid.");
      }

      let discountAmount: number;

      if (voucher.discountType === DiscountType.percentage) {
        discountAmount = (amount * voucher.discountValue) / 100;
        description += ` | Diskon ${voucher.code} (${
          voucher.discountValue
        }%): ${formatCurrency(discountAmount)}`;
      } else if (voucher.discountType === DiscountType.flat) {
        discountAmount = voucher.discountValue;
        description += ` | Diskon ${voucher.code} (Flat: ${formatCurrency(
          discountAmount
        )}): ${formatCurrency(discountAmount)}`;
      } else {
        throw new Error("Tipe diskon tidak valid");
      }
    }

    const invoiceData = await createInvoice({
      external_id: booking.id,
      description,
      amount: finalPrice,
      success_redirect_url: "http://localhost:5173/cart",
      failure_redirect_url: "http://localhost:5173/cart",
      user: {
        name: user.name,
        phoneNumber: user.phoneNumber,
        email: user.email,
      },
    });

    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        externalId: invoiceData.id,
        invoiceUrl: invoiceData.invoice_url,
      },
    });

    await sendPaymentReminderEmail(booking.id);

    await scheduleArchival(
      booking.id,
      new Date(data.date),
      schedule.studio.category.slug
    );

    return { booking, invoiceUrl: invoiceData.invoice_url };
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error creating booking: " + error.message);
    } else {
      throw new Error("Unknown error creating booking");
    }
  }
}

interface DecodedToken extends JwtPayload {
  userId: string;
}

export async function getCurrentBookings(token: string) {
  const decoded = jwt.verify(token, JWT_SECRET) as DecodedToken;
  const { userId } = decoded;

  if (!userId) {
    throw new Error("User ID tidak boleh kosong");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new Error("User tidak ditemukan");
  }

  const currentBookings = await prisma.booking.findMany({
    where: {
      userId: user.id,
      isArchived: false,
      paymentStatus: {
        in: [PaymentStatus.pending, PaymentStatus.completed],
      },
    },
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
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return currentBookings;
}

export async function getBookingById(bookingId: string) {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
    });
    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error("Error fetching booking: " + error.message);
    } else {
      throw new Error("Unknown error fetching booking");
    }
  }
}

export async function updateBookingPayment(payload: any) {
  const { external_id, status } = payload;

  let paymentStatus: PaymentStatus;
  if (status === "PAID") {
    paymentStatus = PaymentStatus.completed;
  } else if (status === "EXPIRED") {
    paymentStatus = PaymentStatus.failed;
  } else {
    paymentStatus = PaymentStatus.pending;
  }

  try {
    const booking = await prisma.$transaction(async (prisma) => {
      const updatedBooking = await prisma.booking.update({
        where: { id: external_id },
        data: { paymentStatus },
        include: {
          user: true,
          schedule: {
            include: {
              studio: {
                include: {
                  category: true,
                },
              },
            },
          },
        },
      });

      const userEmail = updatedBooking.user?.email;

      if (paymentStatus === PaymentStatus.completed) {
        if (!userEmail) {
          throw new Error("Email tidak ditemukan untuk booking ini.");
        }

        await sendBookingConfirmationEmail(userEmail, updatedBooking.id);

        if (!updatedBooking.schedule) {
          throw new Error("Jadwal tidak ditemukan.");
        }

        await cancelExistingDeletionJob(updatedBooking.id);
        await scheduleArchival(
          updatedBooking.id,
          updatedBooking.date,
          updatedBooking.schedule.studio.category.slug
        );

        const verifiedBooking = await prisma.booking.findUnique({
          where: { id: external_id },
        });

        if (verifiedBooking?.paymentStatus === PaymentStatus.completed) {
          // simpan pembayaran sukses
          await prisma.history.create({
            data: {
              userId: updatedBooking.userId,
              bookingId: updatedBooking.id,
              action: "PAYMENT_COMPLETED",
              description: `Booking ID: ${updatedBooking.id} Berhasil Dibayar`,
            },
          });
        }
      } else if (paymentStatus === PaymentStatus.failed) {
        if (updatedBooking.schedule) {
          await prisma.schedule.update({
            where: { id: updatedBooking.schedule.id },
            data: { available: true },
          });

          await prisma.booking.update({
            where: { id: updatedBooking.id },
            data: { isArchived: true },
          });

          if (userEmail) {
            console.log(`Sending failure notification email to: ${userEmail}`);
            await sendFailureNotificationEmail(
              userEmail,
              updatedBooking.id,
              updatedBooking.user
            );
          }
        }
      }

      return updatedBooking;
    });

    return booking;
  } catch (error: unknown) {
    if (error instanceof Error) {
      throw new Error(
        "Error updating booking payment status: " + error.message
      );
    } else {
      throw new Error("Unknown error updating booking payment status");
    }
  }
}

const scheduledJobs: Record<string, any> = {};

async function scheduleArchival(
  bookingId: string,
  bookingDate: Date,
  studioCategorySlug: string
) {
  let archiveDurationMinutes: number;
  switch (studioCategorySlug) {
    case "small-studio":
      archiveDurationMinutes = 15;
      break;
    case "medium-studio":
      archiveDurationMinutes = 25;
      break;
    case "large-studio":
      archiveDurationMinutes = 45;
      break;
    default:
      console.error("Invalid studio category slug");
      return;
  }

  const now = new Date();
  const bookingEndTime = new Date(
    Math.max(now.getTime(), bookingDate.getTime()) +
      archiveDurationMinutes * 60000
  );

  const studioKey = `${studioCategorySlug}-${bookingId}`;
  if (scheduledJobs[studioKey]) {
    console.warn(`Job untuk booking ${bookingId} sudah terjadwal.`);
    return;
  }

  if (bookingEndTime <= now) {
    console.warn("Tanggal sudah lewat. Job tidak dijadwalkan.");
    return;
  }

  await cancelExistingDeletionJob(bookingId);

  scheduledJobs[studioKey] = {
    job: scheduleJob(bookingEndTime, async () => {
      try {
        await prisma.studio.findMany({
          where: { category: { slug: studioCategorySlug } },
          include: { schedules: true },
        });

        const booking = await prisma.booking.findUnique({
          where: { id: bookingId },
          include: {
            user: true,
            schedule: {
              include: {
                studio: {
                  include: {
                    category: true,
                  },
                },
              },
            },
          },
        });

        if (!booking) {
          console.warn("Booking tidak ditemukan");
          return;
        }

        const userEmail = booking.user?.email;
        const userName = booking.user?.name || "Pengguna";

        if (booking.paymentStatus === PaymentStatus.completed) {
          if (userEmail && !scheduledJobs[studioKey].emailSent) {
            await sendReviewRequestEmail(userEmail, bookingId, {
              name: userName,
            });
            scheduledJobs[studioKey].emailSent = true;
          }

          await prisma.booking.update({
            where: { id: bookingId },
            data: { isArchived: true },
          });
          console.log("Booking archived.");

          if (booking.scheduleId) {
            await prisma.schedule.update({
              where: { id: booking.scheduleId },
              data: { available: true },
            });
          }

          const studioName = booking.schedule.studio.name;
          const studioCategory = booking.schedule.studio.category.name;
          console.log(
            `Pengarsipan booking untuk studio ${studioName} dengan kategori ${studioCategory} dijadwalkan pada ${bookingEndTime}.`
          );
        }

        delete scheduledJobs[studioKey];
      } catch (error) {
        console.error("Error processing booking:", error);
      }
    }),
    emailSent: false,
  };
}

async function cancelExistingDeletionJob(bookingId: string) {
  try {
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
      },
    });

    if (!booking) {
      console.warn(`Booking dengan ID ${bookingId} tidak ditemukan.`);
      return;
    }

    const studioCategorySlug = booking.schedule.studio.category.slug;
    const studioKey = `${studioCategorySlug}-${bookingId}`;
    const job = scheduledJobs[studioKey];

    if (job && job.job && typeof job.job.cancel === "function") {
      job.job.cancel();
      delete scheduledJobs[studioKey];
    }
  } catch (error) {
    console.error(
      `Error saat membatalkan job untuk booking ${bookingId}:`,
      error
    );
  }
}
