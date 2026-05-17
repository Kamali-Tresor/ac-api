-- AlterTable
ALTER TABLE "Review" ADD COLUMN     "ratingAccuracy" DOUBLE PRECISION,
ADD COLUMN     "ratingCheckIn" DOUBLE PRECISION,
ADD COLUMN     "ratingCleanliness" DOUBLE PRECISION,
ADD COLUMN     "ratingCommunication" DOUBLE PRECISION,
ADD COLUMN     "ratingLocation" DOUBLE PRECISION,
ADD COLUMN     "ratingValue" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "GuestReview" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT NOT NULL,
    "hostId" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "overallRating" INTEGER NOT NULL,
    "cleanliness" INTEGER NOT NULL,
    "communication" INTEGER NOT NULL,
    "respect" INTEGER NOT NULL,
    "houseRules" INTEGER NOT NULL,
    "recommend" BOOLEAN NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GuestReview_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GuestReview_bookingId_key" ON "GuestReview"("bookingId");

-- CreateIndex
CREATE INDEX "GuestReview_guestId_idx" ON "GuestReview"("guestId");

-- CreateIndex
CREATE INDEX "GuestReview_hostId_idx" ON "GuestReview"("hostId");

-- AddForeignKey
ALTER TABLE "GuestReview" ADD CONSTRAINT "GuestReview_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestReview" ADD CONSTRAINT "GuestReview_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestReview" ADD CONSTRAINT "GuestReview_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
