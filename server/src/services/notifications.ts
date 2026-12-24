import { prisma } from "../lib/prisma.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { PinVisibility } from "../generated/prisma/enums.js";
import { isOnline, sendToUser } from "../realtime/socketServer.js";
import { notificationSelect, toNotificationResponse } from "./notificationView.js";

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

function countUnread(userId: string) {
    return prisma.notification.count({ where: { recipient_id: userId, read_at: null } });
}

// PUSHING TO OPEN TABS

async function sendNew(notificationIds: string[]) {
    if (notificationIds.length === 0) return;

    const rows = await prisma.notification.findMany({
        where: { id: { in: notificationIds } },
        select: notificationSelect,
    });
    for (const row of rows) {
        sendToUser(row.recipient_id, {
            type: "notification:new",
            notification: toNotificationResponse(row),
            unread: await countUnread(row.recipient_id),
        });
    }
}

async function sendRemoved(recipientId: string, ids: string[]) {
    if (ids.length === 0 || !isOnline(recipientId)) return;
    sendToUser(recipientId, { type: "notification:removed", ids, unread: await countUnread(recipientId) });
}

export function pushSync(userId: string) {
    return safely("sync", async () => {
        if (!isOnline(userId)) return;
        sendToUser(userId, { type: "notification:sync", unread: await countUnread(userId) });
    });
}

export function pushRemoved(userId: string, ids: string[]) {
    return safely("removed", () => sendRemoved(userId, ids));
}

//BUILDING BLOCKS

// replaces an earlier notification of the same kind
async function replace(where: Prisma.NotificationWhereInput, data: Prisma.NotificationUncheckedCreateInput) {
    const { removedIds, createdId } = await prisma.$transaction(async (tx) => {
        const old = await tx.notification.findMany({ where, select: { id: true } });
        const removedIds = old.map((n) => n.id);
        await tx.notification.deleteMany({ where: { id: { in: removedIds } } });
        const created = await tx.notification.create({ data, select: { id: true } });
        return { removedIds, createdId: created.id };
    });

    // push only after the transaction has committed
    await sendRemoved(data.recipient_id, removedIds);
    if (isOnline(data.recipient_id)) await sendNew([createdId]);
}

async function remove(recipientId: string, where: Prisma.NotificationWhereInput) {
    const old = await prisma.notification.findMany({
        where: { ...where, recipient_id: recipientId },
        select: { id: true },
    });
    if (old.length === 0) return;

    const ids = old.map((n) => n.id);
    await prisma.notification.deleteMany({ where: { id: { in: ids } } });
    await sendRemoved(recipientId, ids);
}

// EVENTS

export function notifyFollow(actorId: string, recipientId: string) {
    return safely("follow", () =>
        replace(
            { type: "follow", actor_id: actorId, recipient_id: recipientId },
            { type: "follow", actor_id: actorId, recipient_id: recipientId },
        ),
    );
}

export function retractFollow(actorId: string, recipientId: string) {
    return safely("retract follow", () => remove(recipientId, { type: "follow", actor_id: actorId }));
}

export function notifyLike(actorId: string, pinId: string) {
    return safely("like", async () => {
        const recipientId = await pinOwnerId(pinId);
        if (!recipientId || recipientId === actorId) return;

        await replace(
            { type: "pin_like", actor_id: actorId, pin_id: pinId },
            { type: "pin_like", actor_id: actorId, recipient_id: recipientId, pin_id: pinId },
        );
    });
}

export function retractLike(actorId: string, pinId: string) {
    return safely("retract like", async () => {
        const recipientId = await pinOwnerId(pinId);
        if (recipientId) await remove(recipientId, { type: "pin_like", actor_id: actorId, pin_id: pinId });
    });
}

export function notifyComment(actorId: string, pinId: string, commentId: string) {
    return safely("comment", async () => {
        const recipientId = await pinOwnerId(pinId);
        if (!recipientId || recipientId === actorId) return;

        const created = await prisma.notification.create({
            data: { type: "pin_comment", actor_id: actorId, recipient_id: recipientId, pin_id: pinId, comment_id: commentId },
            select: { id: true },
        });
        if (isOnline(recipientId)) await sendNew([created.id]);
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

        const created = await prisma.notification.createManyAndReturn({
            data: friends.map((f) => ({
                type: "friend_pin" as const,
                actor_id: authorId,
                recipient_id: f.followee_id,
                pin_id: pinId,
            })),
            select: { id: true, recipient_id: true },
        });

        await sendNew(created.filter((n) => isOnline(n.recipient_id)).map((n) => n.id));
    });
}