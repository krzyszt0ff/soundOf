import type { NotificationResponse } from "../services/notificationView.js";

// everything the server can push to an open tab; 'unread' keeps the bell dot in sync
export type RealtimeMessage =
    | { type: "notification:new"; notification: NotificationResponse; unread: number }
    | { type: "notification:removed"; ids: string[]; unread: number }
    | { type: "notification:sync"; unread: number };