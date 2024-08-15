/*
  Warnings:

  - You are about to drop the column `xenditInvoiceId` on the `Booking` table. All the data in the column will be lost.
  - You are about to drop the column `xenditPaymentId` on the `Booking` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[externalId]` on the table `Booking` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[invoiceUrl]` on the table `Booking` will be added. If there are existing duplicate values, this will fail.
  - Made the column `email` on table `Booking` required. This step will fail if there are existing NULL values in that column.
  - Made the column `phoneNumber` on table `Booking` required. This step will fail if there are existing NULL values in that column.
  - Made the column `paymentProof` on table `Booking` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Booking" DROP COLUMN "xenditInvoiceId",
DROP COLUMN "xenditPaymentId",
ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "invoiceUrl" TEXT,
ALTER COLUMN "email" SET NOT NULL,
ALTER COLUMN "phoneNumber" SET NOT NULL,
ALTER COLUMN "paymentProof" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Booking_externalId_key" ON "Booking"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Booking_invoiceUrl_key" ON "Booking"("invoiceUrl");
