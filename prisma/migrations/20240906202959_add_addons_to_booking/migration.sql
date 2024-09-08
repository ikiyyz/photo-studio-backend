/*
  Warnings:

  - You are about to drop the column `paymentProof` on the `Booking` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Booking" DROP COLUMN "paymentProof",
ADD COLUMN     "extraPeople" INTEGER,
ADD COLUMN     "printPhoto" INTEGER;
