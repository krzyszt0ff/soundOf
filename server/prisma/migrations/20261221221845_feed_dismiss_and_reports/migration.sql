-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('spam', 'offensive', 'harassment', 'explicit', 'other');

-- AlterTable
ALTER TABLE "PinView" ADD COLUMN     "dismissed" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "PinReport" (
    "id" TEXT NOT NULL,
    "pin_id" TEXT NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "reason" "ReportReason" NOT NULL,
    "details" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PinReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PinReport_pin_id_reporter_id_key" ON "PinReport"("pin_id", "reporter_id");

-- AddForeignKey
ALTER TABLE "PinReport" ADD CONSTRAINT "PinReport_pin_id_fkey" FOREIGN KEY ("pin_id") REFERENCES "Pin"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PinReport" ADD CONSTRAINT "PinReport_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
