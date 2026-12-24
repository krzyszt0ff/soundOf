import * as z from "zod";

const latParam = z.coerce.number().min(-90).max(90);
const lonParam = z.coerce.number().min(-180).max(180);
const limitParam = z.coerce.number().int().min(1).max(30).default(10);

// everything needed to continue a feed session: origin, mode and position
const feedCursorSchema = z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    include_seen: z.boolean(),
    d: z.number().nonnegative(),
    id: z.uuid(),
});

export type FeedCursor = z.infer<typeof feedCursorSchema>;

export function encodeFeedCursor(cursor: FeedCursor): string {
    return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

const cursorParam = z.string().max(500).transform((value, ctx) => {
    try {
        const json: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
        const parsed = feedCursorSchema.safeParse(json);
        if (parsed.success) return parsed.data;
    } catch {
        // invalid base64 or JSON, reported below
    }
    ctx.issues.push({ code: "custom", message: "Invalid cursor", input: value });
    return z.NEVER;
});

const firstPageSchema = z.object({
    lat: latParam,
    lon: lonParam,
    include_seen: z.stringbool().default(false),
    limit: limitParam,
});

const nextPageSchema = z.object({
    cursor: cursorParam,
    limit: limitParam,
});

// order matters: union returns the first variant that matches
export const feedQuerySchema = z.union([nextPageSchema, firstPageSchema]);

export const markSeenSchema = z.object({
    pin_ids: z.array(z.uuid()).min(1).max(100),
});

export const dismissSchema = z.object({
    pin_id: z.uuid(),
});