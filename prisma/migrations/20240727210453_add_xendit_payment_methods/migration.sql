-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "PaymentMethod" ADD VALUE 'credit_card';
ALTER TYPE "PaymentMethod" ADD VALUE 'e_wallet';
ALTER TYPE "PaymentMethod" ADD VALUE 'virtual_account';
ALTER TYPE "PaymentMethod" ADD VALUE 'retail_outlet';
ALTER TYPE "PaymentMethod" ADD VALUE 'qr_code';

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "xenditInvoiceId" TEXT,
ADD COLUMN     "xenditPaymentId" TEXT;

-- AlterTable
ALTER TABLE "StudioCategory" ALTER COLUMN "updatedAt" SET DEFAULT CURRENT_TIMESTAMP;
