/*
  Warnings:

  - You are about to drop the column `description` on the `Studio` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Studio" DROP COLUMN "description",
ADD COLUMN     "capacity" TEXT,
ADD COLUMN     "inclusions" TEXT;
