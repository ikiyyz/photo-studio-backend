import prisma from "../../src/lib/db";
import { DiscountType } from "@prisma/client";

export const seedVouchers = async () => {
  const categories = await prisma.studioCategory.findMany();

  // tanggal awal kampanye voucher
  const campaignStartDate = new Date("2024-09-29");
  const oneWeekLater = new Date(campaignStartDate);
  oneWeekLater.setDate(campaignStartDate.getDate() + 7);
  const twoWeeksLater = new Date(campaignStartDate);
  twoWeeksLater.setDate(campaignStartDate.getDate() + 14);
  const oneMonthLater = new Date(campaignStartDate);
  oneMonthLater.setMonth(campaignStartDate.getMonth() + 1); // satu bulan
  const twoMonthsLater = new Date(campaignStartDate);
  twoMonthsLater.setMonth(campaignStartDate.getMonth() + 2); // dua bulan

  const vouchers = [
    {
      code: "FLASH10",
      discountType: DiscountType.percentage,
      discountValue: 10, // sesuai kebutuhan
      expirationDate: twoMonthsLater, // 29 november 2024
      minimumPurchaseAmount: 120000, // sesuai kebutuhan
      maxUsage: 10, // sesuai kebutuhan
      categoryId:
        categories.find((category) => category.name === "Small Studio")?.id ||
        null,
    },
    {
      code: "SMILE50",
      discountType: DiscountType.flat,
      discountValue: 50000,
      expirationDate: oneMonthLater, // 29 oktober 2024
      minimumPurchaseAmount: 150000,
      maxUsage: 5,
      categoryId:
        categories.find((category) => category.name === "Small Studio")?.id ||
        null,
    },
    {
      code: "POSE15",
      discountType: DiscountType.percentage,
      discountValue: 15,
      expirationDate: twoMonthsLater, // 29 november 2024
      minimumPurchaseAmount: 240000,
      maxUsage: 10,
      categoryId:
        categories.find((category) => category.name === "Medium Studio")?.id ||
        null,
    },
    {
      code: "CLICK75",
      discountType: DiscountType.flat,
      discountValue: 75000,
      expirationDate: oneMonthLater, // 29 oktober 2024
      minimumPurchaseAmount: 250000,
      maxUsage: 5,
      categoryId:
        categories.find((category) => category.name === "Medium Studio")?.id ||
        null,
    },
    {
      code: "SNAP20",
      discountType: DiscountType.percentage,
      discountValue: 20,
      expirationDate: twoMonthsLater, // 29 november 2024
      minimumPurchaseAmount: 550000,
      maxUsage: 10,
      categoryId:
        categories.find((category) => category.name === "Large Studio")?.id ||
        null,
    },
    {
      code: "GLAM100",
      discountType: DiscountType.flat,
      discountValue: 100000,
      expirationDate: oneMonthLater, // 29 oktober 2024
      minimumPurchaseAmount: 600000,
      maxUsage: 5,
      categoryId:
        categories.find((category) => category.name === "Large Studio")?.id ||
        null,
    },
    {
      code: "FREESHIP",
      discountType: DiscountType.percentage,
      discountValue: 20, // sesuai kebutuhan
      expirationDate: twoMonthsLater, // 29 november 2024
      minimumPurchaseAmount: 0,
      maxUsage: 20,
      categoryId: null,
    },
  ];

  let anyNewVouchersAdded = false;

  for (const voucher of vouchers) {
    const existingVoucher = await prisma.voucher.findUnique({
      where: {
        code: voucher.code,
      },
    });

    if (!existingVoucher) {
      await prisma.voucher.create({
        data: {
          code: voucher.code,
          discountType: voucher.discountType,
          discountValue: voucher.discountValue,
          expirationDate: voucher.expirationDate,
          minimumPurchaseAmount: voucher.minimumPurchaseAmount,
          maxUsage: voucher.maxUsage,
          categoryId: voucher.categoryId || null,
        },
      });
      console.log(`Added voucher with code: ${voucher.code}`);
      anyNewVouchersAdded = true;
    } else {
      console.log(`Voucher with code: ${voucher.code} already exists`);
    }
  }

  if (anyNewVouchersAdded) {
    console.log("Seeding Vouchers complete!");
  } else {
    console.log("No new Voucher records were added.");
  }
};
