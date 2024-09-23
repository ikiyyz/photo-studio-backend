/*
  Warnings:

  - You are about to drop the column `isArchived` on the `BookingConfirmation` table. All the data in the column will be lost.
  - You are about to drop the column `isArchived` on the `PaymentReminder` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "BookingConfirmation" DROP COLUMN "isArchived";

-- AlterTable
ALTER TABLE "PaymentReminder" DROP COLUMN "isArchived";
