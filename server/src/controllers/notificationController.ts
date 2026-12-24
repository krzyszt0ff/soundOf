import { Request, Response } from "express";
import * as z from "zod";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import { encodeCursor } from "../schemas/cursor.js";
import { markReadSchema, notificationIdSchema, notificationsQuerySchema } from "../schemas/notificationSchemas.js";

const notificationSelect = {
    id: true,
    type: true,
    created_at: true,
    read_at: true,
    actor: {
        select: {
            id: true,
            display_name: true,
            avatar_key: true,
            user: { select: { username: true } },
        },
    },
    pin: {
        select: {
            id: true,
            lat: true,
            lon: true,
            track: { select: { name: true, album: { select: { cover_url: true } } } },
        },
    },
    comment: { select: { comment: true } },
} satisfies Prisma.NotificationSelect;

type NotificationRow = Prisma.NotificationGetPayload<{ select: typeof notificationSelect }>;

function toNotificationResponse(n: NotificationRow) {
    return {
        id: n.id,
        type: n.type,
        created_at: n.created_at,
        read: n.read_at !== null,
        actor: {
            id: n.actor.id,
            username: n.actor.user.username,
            display_name: n.actor.display_name,
            avatar_key: n.actor.avatar_key,
        },
        pin: n.pin && {
            id: n.pin.id,
            lat: n.pin.lat,
            lon: n.pin.lon,
            track_name: n.pin.track.name,
            cover_url: n.pin.track.album.cover_url,
        },
        comment: n.comment?.comment ?? null,
    };
}

export async function listNotifications(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = notificationsQuerySchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { limit, cursor } = result.data;

    try {
        const rows = await prisma.notification.findMany({
            where: {
                recipient_id: userId,
                // keyset: older than the last one we sent, ties broken by id
                ...(cursor && {
                    OR: [
                        { created_at: { lt: new Date(cursor.t) } },
                        { created_at: new Date(cursor.t), id: { lt: cursor.id } },
                    ],
                }),
            },
            orderBy: [{ created_at: "desc" }, { id: "desc" }],
            take: limit + 1,
            select: notificationSelect,
        });

        const page = rows.slice(0, limit);
        const last = page.at(-1);

        return res.status(200).json({
            success: true,
            notifications: page.map(toNotificationResponse),
            next_cursor:
                rows.length > limit && last
                    ? encodeCursor({ t: last.created_at.toISOString(), id: last.id })
                    : null,
        });
    } catch (err) {
        console.error("List notifications error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function unreadCount(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    try {
        const count = await prisma.notification.count({ where: { recipient_id: userId, read_at: null } });
        return res.status(200).json({ success: true, count });
    } catch (err) {
        console.error("Unread count error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function markNotificationsRead(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = markReadSchema.safeParse(req.body ?? {});
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { ids } = result.data;

    try {
        const { count } = await prisma.notification.updateMany({
            where: { recipient_id: userId, read_at: null, ...(ids && { id: { in: ids } }) },
            data: { read_at: new Date() },
        });
        return res.status(200).json({ success: true, count });
    } catch (err) {
        console.error("Mark notifications read error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function clearNotifications(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    try {
        await prisma.notification.deleteMany({ where: { recipient_id: userId } });
        return res.status(204).end();
    } catch (err) {
        console.error("Clear notifications error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function deleteNotification(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = notificationIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        const { count } = await prisma.notification.deleteMany({
            where: { id: result.data.id, recipient_id: userId },
        });
        if (count === 0) {
            return res.status(404).json({ success: false, error: "Notification not found" });
        }
        return res.status(204).end();
    } catch (err) {
        console.error("Delete notification error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}