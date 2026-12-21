import { Request, Response } from "express";
import * as z from "zod";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import { encodeFeedCursor, feedQuerySchema, markSeenSchema, dismissSchema } from "../schemas/feedSchemas.js";
import { visiblePinsSql } from "../services/pinVisibility.js";
import { pinSelect } from "./pinController.js";
import { dismissPinFor } from "../services/pinViews.js";

const SEEN_TTL_DAYS = 30;

export async function getFeed(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = feedQuerySchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const query = result.data;
    const session = "cursor" in query ? query.cursor : query;
    const after = "cursor" in query ? query.cursor : null;
    const { lat, lon, include_seen } = session;

    const hiddenSql = include_seen
        ? Prisma.sql`v.dismissed`
        : Prisma.sql`(v.dismissed OR v.seen_at > now() - make_interval(days => ${SEEN_TTL_DAYS}::int))`;

    const afterSql = after
        ? Prisma.sql`WHERE (c.distance, c.id) > (${after.d}::float8, ${after.id}::text)`
        : Prisma.empty;

    try {
        const rows = await prisma.$queryRaw<{ id: string; distance: number }[]>`
            WITH origin AS (
                SELECT ST_SetSRID(ST_MakePoint(${lon}::float8, ${lat}::float8), 4326)::geography AS g
            ),
            candidates AS (
                SELECT p.id,
                       ST_Distance(ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)::geography, origin.g) AS distance
                FROM "Pin" p, origin
                WHERE ${visiblePinsSql(viewerId)}
                  AND p.user_id <> ${viewerId}
                  AND NOT EXISTS (
                    SELECT 1 FROM "PinView" v
                    WHERE v.user_id = ${viewerId}
                    AND v.pin_id = p.id
                    AND ${hiddenSql}
                )
            )
            SELECT c.id, c.distance
            FROM candidates c
            ${afterSql}
            ORDER BY c.distance, c.id
            LIMIT ${query.limit + 1}::int
        `;

        const page = rows.slice(0, query.limit);
        const last = page.at(-1);
        const nextCursor = rows.length > query.limit && last
            ? encodeFeedCursor({ lat, lon, include_seen, d: last.distance, id: last.id })
            : null;

        if (page.length === 0) {
            return res.status(200).json({ success: true, pins: [], next_cursor: null });
        }

        const pins = await prisma.pin.findMany({
            where: { id: { in: page.map((row) => row.id) } },
            select: {
                ...pinSelect,
                likes: { where: { user_id: viewerId }, select: { user_id: true } },
            },
        });

        const pinsById = new Map(pins.map((pin) => [pin.id, pin]));
        const ordered = page.flatMap((row) => {
            const pin = pinsById.get(row.id);
            if (!pin) return [];
            const { likes, ...rest } = pin;
            return [{ ...rest, liked_by_me: likes.length > 0, distance_m: Math.round(row.distance) }];
        });

        return res.status(200).json({ success: true, pins: ordered, next_cursor: nextCursor });
    } catch (err) {
        console.error("Get feed error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

// the client sends JSON as text/plain (a "simple request" with no CORS preflight)
function parseJsonBody(body: unknown): unknown {
    if (typeof body !== "string") return body;
    try {
        return JSON.parse(body);
    } catch {
        return null;
    }
}

export async function markPinsSeen(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = markSeenSchema.safeParse(parseJsonBody(req.body));
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        await prisma.$executeRaw`
            INSERT INTO "PinView" (user_id, pin_id, seen_at)
            SELECT ${viewerId}::text, p.id, now()
            FROM "Pin" p
            WHERE p.id = ANY(${result.data.pin_ids}::text[])
            ON CONFLICT (user_id, pin_id) DO UPDATE SET seen_at = EXCLUDED.seen_at
        `;
        return res.status(204).end();
    } catch (err) {
        console.error("Mark pins seen error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function dismissPin(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = dismissSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        await dismissPinFor(viewerId, result.data.pin_id);
        return res.status(204).end();
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        console.error("Dismiss pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}