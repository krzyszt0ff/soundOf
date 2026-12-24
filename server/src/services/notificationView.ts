import type { Prisma } from "../generated/prisma/client.js";

export const notificationSelect = {
    id: true,
    recipient_id: true,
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

export function toNotificationResponse(n: NotificationRow) {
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

export type NotificationResponse = ReturnType<typeof toNotificationResponse>;