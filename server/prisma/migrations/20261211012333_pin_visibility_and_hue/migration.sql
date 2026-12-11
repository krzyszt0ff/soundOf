-- CreateEnum
CREATE TYPE "PinVisibility" AS ENUM ('public', 'friends', 'private');

-- AlterTable
ALTER TABLE "Pin" ADD COLUMN     "hue" INTEGER NOT NULL DEFAULT 135,
ADD COLUMN     "visibility" "PinVisibility" NOT NULL DEFAULT 'public';
