import { env } from "@/src/config/env";
import { storageUrl } from "./urls";

export type NotificationType = "follow" | "pin_like" | "pin_comment" | "friend_pin";

export type AppNotification = {
    id: string;
    type: NotificationType;
    createdAt: string;
    read: boolean;
    actor: { username: string; displayName: string | null; avatarUrl: string | null };
    pin: { id: string; lat: number; lon: number; trackName: string; coverUrl: string | null } | null;
    comment: string | null;
};

export type ServerNotification = {
    id: string;
    type: NotificationType;
    created_at: string;
    read: boolean;
    actor: { id: string; username: string; display_name: string | null; avatar_key: string | null };
    pin: { id: string; lat: number; lon: number; track_name: string; cover_url: string | null } | null;
    comment: string | null;
};

export function toAppNotification(n: ServerNotification): AppNotification {
    return {
        id: n.id,
        type: n.type,
        createdAt: n.created_at,
        read: n.read,
        actor: {
            username: n.actor.username,
            displayName: n.actor.display_name,
            avatarUrl: storageUrl(n.actor.avatar_key),
        },
        pin: n.pin && {
            id: n.pin.id,
            lat: n.pin.lat,
            lon: n.pin.lon,
            trackName: n.pin.track_name,
            coverUrl: n.pin.cover_url,
        },
        comment: n.comment,
    };
}

export type NotificationPage = {
    notifications: AppNotification[];
    nextCursor: string | null;
};

export type NotificationPageResponse =
    | { success: true; notifications: ServerNotification[]; next_cursor: string | null }
    | { success: false; error: unknown };

type UnreadCountResponse = { success: true; count: number } | { success: false; error: unknown };

const BASE_URL = `${env.NEXT_PUBLIC_SERVER_URL}/api/notifications`;

export async function fetchNotifications(cursor?: string, signal?: AbortSignal): Promise<NotificationPage> {
    const params = new URLSearchParams();
    if (cursor) params.set("cursor", cursor);

    const res = await fetch(`${BASE_URL}?${params}`, { credentials: "include", signal });
    const json: NotificationPageResponse = await res.json();
    if (!json.success) throw new Error("Couldn't load notifications");

    return {
        notifications: json.notifications.map(toAppNotification),
        nextCursor: json.next_cursor,
    };
}

export async function fetchUnreadCount(): Promise<number | null> {
    try {
        const res = await fetch(`${BASE_URL}/unread-count`, { credentials: "include" });
        const json: UnreadCountResponse = await res.json();
        return json.success ? json.count : null;
    } catch {
        return null;
    }
}

export async function markNotificationsRead(ids?: string[]): Promise<boolean> {
    try {
        const res = await fetch(`${BASE_URL}/read`, {
            method: "POST",
            credentials: "include",
            ...(ids && {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids }),
            }),
        });
        return res.ok;
    } catch {
        return false;
    }
}

export async function clearNotifications(): Promise<boolean> {
    try {
        const res = await fetch(BASE_URL, { method: "DELETE", credentials: "include" });
        return res.ok;
    } catch {
        return false;
    }
}

export async function deleteNotification(id: string): Promise<boolean> {
    try {
        const res = await fetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}