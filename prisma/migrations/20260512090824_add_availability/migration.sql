-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "blockedDates" TIMESTAMP(3)[],
ADD COLUMN     "maxStay" INTEGER,
ADD COLUMN     "minStay" INTEGER NOT NULL DEFAULT 1;
