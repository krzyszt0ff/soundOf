-- CreateEnum
CREATE TYPE "XpReason" AS ENUM ('pin_drop', 'pin_like');

-- CreateTable
CREATE TABLE "XpEvent" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" "XpReason" NOT NULL,
    "pin_id" TEXT,
    "track_id" TEXT,
    "actor_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "XpEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "XpEvent_user_id_reason_created_at_idx" ON "XpEvent"("user_id", "reason", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "XpEvent_user_id_reason_track_id_key" ON "XpEvent"("user_id", "reason", "track_id");

-- CreateIndex
CREATE UNIQUE INDEX "XpEvent_reason_pin_id_actor_id_key" ON "XpEvent"("reason", "pin_id", "actor_id");

-- AddForeignKey
ALTER TABLE "XpEvent" ADD CONSTRAINT "XpEvent_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "XpEvent" ADD CONSTRAINT "XpEvent_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "UserProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "XpEvent" ADD CONSTRAINT "XpEvent_pin_id_fkey" FOREIGN KEY ("pin_id") REFERENCES "Pin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "XpEvent" ADD CONSTRAINT "XpEvent_track_id_fkey" FOREIGN KEY ("track_id") REFERENCES "Track"("id") ON DELETE SET NULL ON UPDATE CASCADE;
