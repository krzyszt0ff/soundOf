-- AlterTable
ALTER TABLE "Artist" ADD COLUMN     "fans" INTEGER,
ADD COLUMN     "fans_updated_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Pin" ADD COLUMN     "niche_score" DOUBLE PRECISION NOT NULL DEFAULT 0;
