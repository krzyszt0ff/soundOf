import { env } from "@/src/config/env";
import { toAppNotification, type AppNotification, type ServerNotification } from "./notifications";
import { toLevel, type ServerLevel } from "./profile";
import type { Level } from "@/src/types/user";

export type XpReason = "pin_drop" | "pin_like";

export type RealtimeMessage =
    | { type: "notification:new"; notification: AppNotification; unread: number }
    | { type: "notification:removed"; ids: string[]; unread: number }
    | { type: "notification:sync"; unread: number }
    | { type: "xp:gained"; amount: number; reason: XpReason; level: Level; leveledUp: boolean };

type ServerRealtimeMessage =
    | { type: "notification:new"; notification: ServerNotification; unread: number }
    | { type: "notification:removed"; ids: string[]; unread: number }
    | { type: "notification:sync"; unread: number }
    | { type: "xp:gained"; amount: number; reason: XpReason; level: ServerLevel; leveled_up: boolean };

const MESSAGE_TYPES = new Set(["notification:new", "notification:removed", "notification:sync", "xp:gained"]);

export function realtimeUrl(): string {
    const url = new URL("/ws", env.NEXT_PUBLIC_SERVER_URL);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    return url.toString();
}

function isServerMessage(value: unknown): value is ServerRealtimeMessage {
    return (
        typeof value === "object" &&
        value !== null &&
        "type" in value &&
        typeof value.type === "string" &&
        MESSAGE_TYPES.has(value.type)
    );
}

export function parseRealtimeMessage(raw: unknown): RealtimeMessage | null {
    if (typeof raw !== "string") return null;

    let data: unknown;
    try {
        data = JSON.parse(raw);
    } catch {
        return null;
    }
    if (!isServerMessage(data)) return null;

    switch (data.type) {
        case "notification:new":
            return { ...data, notification: toAppNotification(data.notification) };
        case "xp:gained":
            return {
                type: "xp:gained",
                amount: data.amount,
                reason: data.reason,
                level: toLevel(data.level),
                leveledUp: data.leveled_up,
            };
        default:
            return data;
    }
}