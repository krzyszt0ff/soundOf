import { prisma } from "../lib/prisma.js";

// marks a pin as "not interested" for this user, so the feed never shows it again
export function dismissPinFor(viewerId: string, pinId: string) {
    return prisma.pinView.upsert({
        where: { user_id_pin_id: { user_id: viewerId, pin_id: pinId } },
        create: { user_id: viewerId, pin_id: pinId, dismissed: true },
        update: { dismissed: true, seen_at: new Date() },
    });
}