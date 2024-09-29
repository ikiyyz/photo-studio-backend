import prisma from "../../src/lib/db";
import { DiscountType } from "@prisma/client";

export const seedVouchers = async () => {
  const categories = await prisma.studioCategory.findMany();

  const currentDate = new Date();
  const oneWeekLater = new Date(currentDate);
  oneWeekLater.setDate(currentDate.getDate() + 7);
  const twoWeeksLater = new Date(currentDate);
  twoWeeksLater.setDate(currentDate.getDate() + 14);

  const vouchers = [
    {
      code: "FLASH10",
      discountType: DiscountType.percentage,
      discountValue: 10,
      expirationDate: twoWeeksLater, // 13 Oktober 2024
      minimumPurchaseAmount: 120000, // sesuai kebutuhan
      maxUsage: 10, // sesuai kebutuh
      categoryId: categories.find(
        (category) => category.name === "Small Studio"
      )?.id,
    },
    {
      code: "SMILE50",
      discountType: DiscountType.flat,
      discountValue: 50000,
      expirationDate: oneWeekLater, // 6 Oktober 2024
      minimumPurchaseAmount: 150000,
      maxUsage: 5,
      categoryId: categories.find(
        (category) => category.name === "Small Studio"
      )?.id,
    },
    {
      code: "POSE15",
      discountType: DiscountType.percentage,
      discountValue: 15,
      expirationDate: twoWeeksLater, // 13 Oktober 2024
      minimumPurchaseAmount: 240000,
      maxUsage: 10,
      categoryId: categories.find(
        (category) => category.name === "Medium Studio"
      )?.id,
    },
    {
      code: "CLICK75",
      discountType: DiscountType.flat,
      discountValue: 75000,
      expirationDate: oneWeekLater, // 6 Oktober 2024
      minimumPurchaseAmount: 250000,
      maxUsage: 5,
      categoryId: categories.find(
        (category) => category.name === "Medium Studio"
      )?.id,
    },
    {
      code: "SNAP20",
      discountType: DiscountType.percentage,
      discountValue: 20,
      expirationDate: twoWeeksLater, // 13 Oktober 2024
      minimumPurchaseAmount: 550000,
      maxUsage: 10,
      categoryId: categories.find(
        (category) => category.name === "Large Studio"
      )?.id,
    },
    {
      code: "GLAM100",
      discountType: DiscountType.flat,
      discountValue: 100000,
      expirationDate: oneWeekLater, // 6 Oktober 2024
      minimumPurchaseAmount: 600000,
      maxUsage: 5,
      categoryId: categories.find(
        (category) => category.name === "Large Studio"
      )?.id,
    },
  ];

  let anyNewVouchersAdded = false;

  for (const voucher of vouchers) {
    if (!voucher.categoryId) {
      console.log(
        `Voucher dengan code ${voucher.code} tidak ditambahkan karena categoryId tidak valid.`
      );
      continue;
    }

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
          categoryId: voucher.categoryId,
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
