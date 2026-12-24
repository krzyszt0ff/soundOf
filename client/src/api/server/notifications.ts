import "server-only";
import { serverFetch } from "./serverFetch";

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