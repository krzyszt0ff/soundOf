-- CreateTable
CREATE TABLE "PinView" (
    "user_id" TEXT NOT NULL,
    "pin_id" TEXT NOT NULL,
    "seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PinView_pkey" PRIMARY KEY ("user_id","pin_id")
);

-- AddForeignKey
ALTER TABLE "PinView" ADD CONSTRAINT "PinView_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "UserProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PinView" ADD CONSTRAINT "PinView_pin_id_fkey" FOREIGN KEY ("pin_id") REFERENCES "Pin"("id") ON DELETE CASCADE ON UPDATE CASCADE;
