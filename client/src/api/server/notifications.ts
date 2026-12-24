import "server-only";
import { serverFetch } from "./serverFetch";
import { toAppNotification, type NotificationPage, type NotificationPageResponse } from "../notifications";

type UnreadCountResponse = { success: true; count: number } | { success: false; error: unknown };

export async function getUnreadCount(): Promise<number> {
    try {
        const res = await serverFetch("/api/notifications/unread-count");
        if (!res.ok) return 0;
        const json: UnreadCountResponse = await res.json();
        return json.success ? json.count : 0;
    } catch {
        return 0;
    }
}

export async function getNotificationsPage(): Promise<NotificationPage | null> {
    try {
        const res = await serverFetch("/api/notifications");
        if (!res.ok) return null;
        const json: NotificationPageResponse = await res.json();
        if (!json.success) return null;
        return {
            notifications: json.notifications.map(toAppNotification),
            nextCursor: json.next_cursor,
        };
    } catch {
        return null;
    }
}