-- AlterTable
ALTER TABLE "BookingConfirmation" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PaymentReminder" ADD COLUMN     "isArchived" BOOLEAN NOT NULL DEFAULT false;
