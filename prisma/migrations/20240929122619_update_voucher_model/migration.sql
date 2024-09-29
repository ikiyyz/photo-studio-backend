/*
  Warnings:

  - You are about to drop the column `discount` on the `Voucher` table. All the data in the column will be lost.
  - Added the required column `categoryId` to the `Voucher` table without a default value. This is not possible if the table is not empty.
  - Added the required column `discountType` to the `Voucher` table without a default value. This is not possible if the table is not empty.
  - Added the required column `discountValue` to the `Voucher` table without a default value. This is not possible if the table is not empty.
  - Added the required column `minimumPurchaseAmount` to the `Voucher` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FLAT');

-- AlterTable
ALTER TABLE "Voucher" DROP COLUMN "discount",
ADD COLUMN     "categoryId" TEXT NOT NULL,
ADD COLUMN     "currentUsage" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "discountType" "DiscountType" NOT NULL,
ADD COLUMN     "discountValue" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "maxUsage" INTEGER,
ADD COLUMN     "minimumPurchaseAmount" DOUBLE PRECISION NOT NULL;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "StudioCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
