import * as z from "zod";
import { cursorParam } from "./cursor.js";

const notificationCursorSchema = z.object({
    t: z.iso.datetime(),
    id: z.uuid(),
});

export const notificationsQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(50).default(20),
    cursor: cursorParam(notificationCursorSchema).optional(),
});

export const markReadSchema = z.object({
    ids: z.array(z.uuid()).min(1).max(100).optional(), // no ids = mark everything as read
});

export const notificationIdSchema = z.object({
    id: z.uuid(),
});