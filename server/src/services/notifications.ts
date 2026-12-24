import { prisma } from "../lib/prisma.js";
import type { PinVisibility } from "../generated/prisma/enums.js";

// notifications are a side effect: a failure here must never break the action that caused it
async function safely(label: string, task: () => Promise<unknown>): Promise<void> {
    try {
        await task();
    } catch (err) {
        console.error(`Notification error (${label}):`, err);
    }
}

async function pinOwnerId(pinId: string): Promise<string | null> {
    const pin = await prisma.pin.findUnique({ where: { id: pinId }, select: { user_id: true } });
    return pin?.user_id ?? null;
}

export function notifyFollow(actorId: string, recipientId: string) {
    return safely("follow", () =>
        prisma.$transaction([
            prisma.notification.deleteMany({ where: { type: "follow", actor_id: actorId, recipient_id: recipientId } }),
            prisma.notification.create({ data: { type: "follow", actor_id: actorId, recipient_id: recipientId } }),
        ]),
    );
}

export function retractFollow(actorId: string, recipientId: string) {
    return safely("retract follow", () =>
        prisma.notification.deleteMany({ where: { type: "follow", actor_id: actorId, recipient_id: recipientId } }),
    );
}

export function notifyLike(actorId: string, pinId: string) {
    return safely("like", async () => {
        const recipientId = await pinOwnerId(pinId);
        if (!recipientId || recipientId === actorId) return;

        await prisma.$transaction([
            prisma.notification.deleteMany({ where: { type: "pin_like", actor_id: actorId, pin_id: pinId } }),
            prisma.notification.create({
                data: { type: "pin_like", actor_id: actorId, recipient_id: recipientId, pin_id: pinId },
            }),
        ]);
    });
}

export function retractLike(actorId: string, pinId: string) {
    return safely("retract like", () =>
        prisma.notification.deleteMany({ where: { type: "pin_like", actor_id: actorId, pin_id: pinId } }),
    );
}

export function notifyComment(actorId: string, pinId: string, commentId: string) {
    return safely("comment", async () => {
        const recipientId = await pinOwnerId(pinId);
        if (!recipientId || recipientId === actorId) return;

        await prisma.notification.create({
            data: { type: "pin_comment", actor_id: actorId, recipient_id: recipientId, pin_id: pinId, comment_id: commentId },
        });
    });
}

export function notifyFriendsAboutPin(authorId: string, pinId: string, visibility: PinVisibility) {
    return safely("friend pin", async () => {
        if (visibility === "private") return;

        // people the author follows who also follow the author back
        const friends = await prisma.userFollowing.findMany({
            where: {
                follower_id: authorId,
                followee: { following: { some: { followee_id: authorId } } },
            },
            select: { followee_id: true },
        });
        if (friends.length === 0) return;

        await prisma.notification.createMany({
            data: friends.map((f) => ({
                type: "friend_pin" as const,
                actor_id: authorId,
                recipient_id: f.followee_id,
                pin_id: pinId,
            })),
        });
    });
}