import type { NotificationResponse } from "../services/notificationView.js";
import type { LevelInfo } from "../services/levels.js";

// everything the server can push to an open tab; 'unread' keeps the bell dot in sync
export type RealtimeMessage =
    | { type: "notification:new"; notification: NotificationResponse; unread: number }
    | { type: "notification:removed"; ids: string[]; unread: number }
    | { type: "notification:sync"; unread: number }
    | { type: "xp:gained"; amount: number; reason: "pin_drop" | "pin_like"; level: LevelInfo; leveled_up: boolean };