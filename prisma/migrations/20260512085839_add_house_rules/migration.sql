-- AlterTable
ALTER TABLE "Listing" ADD COLUMN     "houseRules" TEXT[] DEFAULT ARRAY[]::TEXT[];
