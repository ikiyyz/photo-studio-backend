-- DropForeignKey
ALTER TABLE "Voucher" DROP CONSTRAINT "Voucher_categoryId_fkey";

-- AlterTable
ALTER TABLE "Voucher" ALTER COLUMN "categoryId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Voucher" ADD CONSTRAINT "Voucher_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "StudioCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;
