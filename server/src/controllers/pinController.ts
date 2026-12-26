import { Request, Response } from "express";
import * as z from 'zod';
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import { createPinSchema, nearbyPinSchema, pinIdSchema, pinCommentSchema, commentParamsSchema, boundsPinSchema, reportPinSchema } from "../schemas/pinSchemas.js";
import { ensureTrackFromDeezer } from "../services/trackService.js";
import { DeezerError } from "../services/deezerService.js";
import { paginationQuerySchema, profileIdSchema } from "../schemas/profileSchemas.js";
import { canViewPin, visiblePinsSql, visiblePinsWhere } from "../services/pinVisibility.js";
import { PIN_SORTS, userPinsQuerySchema, PIN_SCOPES } from "../schemas/pinSchemas.js";
import { dismissPinFor } from "../services/pinViews.js";
import { notifyComment, notifyFriendsAboutPin, notifyLike, retractLike } from "../services/notifications.js";
import { nicheScoreOfDeezerTrack } from "../services/niche.js";
import { awardPinDrop, awardPinLike } from "../services/xp.js";

export const pinSelect = {
    id: true,
    lat: true,
    lon: true,
    description: true,
    publish_date: true,
    visibility: true,
    hue: true,
    user: {
        select: {
            id: true,
            display_name: true,
            avatar_key: true,
            user: { select: { username: true } },
        },
    },
    track: {
        select: {
            id: true,
            name: true,
            duration_in_s: true,
            deezer_id: true,
            album: { select: { name: true, cover_url: true } },
            artists: {
                orderBy: { position: "asc" },
                select: { artist: { select: { id: true, name: true } } },
            },
        },
    },
    _count: { select: { likes: true, comments: true } },
} satisfies Prisma.PinSelect;

const COMMENTS_LIMIT = 200;

const commentSelect = {
    id: true,
    comment: true,
    publish_date: true,
    user_id: true,
    user: {
        select: {
            display_name: true,
            avatar_key: true,
            user: { select: { username: true } },
        },
    },
} satisfies Prisma.PinCommentSelect;

type CommentRow = Prisma.PinCommentGetPayload<{ select: typeof commentSelect }>;

function toCommentResponse(c: CommentRow, viewerId: string, isAdmin: boolean) {
    const { user_id, ...rest } = c;
    return { ...rest, can_delete: isAdmin || user_id === viewerId };
}

const METERS_PER_DEGREE = 110_000;

export async function createPin(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = createPinSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { deezer_track_id, lat, lon, description, visibility, hue } = result.data;

    try {
        const trackId = await ensureTrackFromDeezer(deezer_track_id);
        const nicheScore = await nicheScoreOfDeezerTrack(deezer_track_id);

        const pin = await prisma.pin.create({
            data: {
                lat,
                lon,
                description,
                visibility,
                hue,
                niche_score: nicheScore,
                track: { connect: { id: trackId } },
                user: { connect: { id: userId } },
            },
            select: pinSelect,
        });

        
        const xpGained = await awardPinDrop(userId, { id: pin.id, trackId, nicheScore });

        await notifyFriendsAboutPin(userId, pin.id, visibility);

        return res.status(201).json({ success: true, pin, xp_gained: xpGained });

    } catch (err) {
        if (err instanceof DeezerError) {
            if (err.code === 800) {
                return res.status(404).json({ success: false, error: "Track not found" });
            }
            console.error("Deezer error while creating pin:", err);
            return res.status(502).json({ success: false, error: "Music provider unavailable" });
        }
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return res.status(404).json({ success: false, error: "Profile not found" });
        }
        console.error("Create pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function getNearbyPins(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = nearbyPinSchema.safeParse(req.query);
    if(!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { lat, lon, radius, limit } = result.data;

    const dLat = radius / METERS_PER_DEGREE;
    const dLon = radius / (METERS_PER_DEGREE * Math.max(Math.cos(lat * Math.PI / 180), 0.01));

    try {
        const rows = await prisma.$queryRaw<{ id: string; distance: number }[]>`
            WITH center AS (
                SELECT ST_SetSRID(ST_MakePoint(${lon}::float8, ${lat}::float8), 4326) AS geom
            )
            SELECT p.id,
                   ST_Distance(
                       ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)::geography,
                       center.geom::geography
                   ) AS distance
            FROM "Pin" p, center
            WHERE ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)
                      && ST_Expand(center.geom, ${dLon}::float8, ${dLat}::float8)
              AND ST_DWithin(
                      ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)::geography,
                      center.geom::geography,
                      ${radius}::float8
                  )
              AND ${visiblePinsSql(viewerId)}
            ORDER BY distance
            LIMIT ${limit}::int
        `;

        if (rows.length === 0) {
            return res.status(200).json({ success: true, pins: [] });
        }

        const pins = await prisma.pin.findMany({
            where: { id: { in: rows.map((r) => r.id ) } },
            select: pinSelect,
        });

        const distanceById = new Map(rows.map((r) => [r.id, r.distance]));
        const sorted = pins
            .map((p) => ({ ...p, distance_m: Math.round(distanceById.get(p.id)!) }))
            .sort((a, b) => a.distance_m - b.distance_m );
        
        return res.status(200).json({ success: true, pins: sorted });
    } catch (err) {
        console.error("Get nearby pins error:", err);
        return res.status(500).json({ success: false, error: "Database error occured" });
    }
}

export async function likePin(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = pinIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { id: pinId } = result.data;

    try {
        if (!(await canViewPin(pinId, userId))) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        const pinLike = await prisma.pinLike.upsert({
            where: { user_id_pin_id: { user_id: userId, pin_id: pinId } },
            create: { user_id: userId, pin_id: pinId },
            update: {},
        });

        await notifyLike(userId, pinId);
        await awardPinLike(userId, pinId);

        return res.status(201).json({ success: true, pinLike });

    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        console.error("Like pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function unlikePin(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = pinIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { id: pinId } = result.data;

    try {
        const pinLike = await prisma.pinLike.deleteMany({
            where: { user_id: userId, pin_id: pinId },
        });

        await retractLike(userId, pinId);

        return res.status(204).send();

    } catch (err) {
        console.error("Unlike pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function reportPin(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const params = pinIdSchema.safeParse(req.params);
    if (!params.success) {
        return res.status(400).json({ success: false, error: z.flattenError(params.error) });
    }

    const body = reportPinSchema.safeParse(req.body);
    if (!body.success) {
        return res.status(400).json({ success: false, error: z.flattenError(body.error) });
    }

    const { id: pinId } = params.data;
    const { reason, details } = body.data;

    try {
        if (!(await canViewPin(pinId, viewerId))) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }

        // save the report and hide the pin for the reporter, all or nothing
        await prisma.$transaction([
            prisma.pinReport.upsert({
                where: { pin_id_reporter_id: { pin_id: pinId, reporter_id: viewerId } },
                create: { pin_id: pinId, reporter_id: viewerId, reason, details },
                update: { reason, details, created_at: new Date() },
            }),
            dismissPinFor(viewerId, pinId),
        ]);

        return res.status(201).json({ success: true });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        console.error("Report pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function commentPin(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const params = pinIdSchema.safeParse(req.params);
    const body = pinCommentSchema.safeParse(req.body);
    if (!params.success) {
        return res.status(400).json({ success: false, error: z.flattenError(params.error) });
    }
    if (!body.success) {
        return res.status(400).json({ success: false, error: z.flattenError(body.error) });
    }

    const { id: pinId } = params.data;
    const isAdmin = req.user?.role === "admin";

    try {
        if (!(await canViewPin(pinId, userId))) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }

        const created = await prisma.pinComment.create({
            data: { pin_id: pinId, user_id: userId, comment: body.data.comment },
            select: commentSelect,
        });

        await notifyComment(userId, pinId, created.id);

        return res.status(201).json({ success: true, comment: toCommentResponse(created, userId, isAdmin) });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        console.error("Create pin comment error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function deleteComment(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = commentParamsSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { id: pinId, commentId } = result.data;
    const isAdmin = req.user?.role === "admin";

    try {
        const { count } = await prisma.pinComment.deleteMany({
            where: {
                id: commentId,
                pin_id: pinId,
                // admin can delete any comment, others only their own
                ...(isAdmin ? {} : { user_id: userId }),
            },
        });

        if (count === 0) {
            return res.status(404).json({ success: false, error: "Comment not found" });
        }
        return res.status(204).send();
    } catch (err) {
        console.error("Delete comment error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function deletePin(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = pinIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { id: pinId } = result.data;
    const isAdmin = req.user?.role === "admin";

    try {
        const { count } = await prisma.pin.deleteMany({
            where: {
                id: pinId,
                // admin can delete any pin, others only their own
                ...(isAdmin ? {} : { user_id: userId }),
            },
        });

        if (count === 0) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }
        return res.status(204).send();
    } catch (err) {
        console.error("Delete pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function viewPinComments(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = pinIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { id: pinId } = result.data;
    const isAdmin = req.user?.role === "admin";

    try {
        if (!(await canViewPin(pinId, viewerId))) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }

        const rows = await prisma.pinComment.findMany({
            where: { pin_id: pinId },
            orderBy: { publish_date: "asc" },
            take: COMMENTS_LIMIT,
            select: commentSelect,
        });

        return res.status(200).json({
            success: true,
            comments: rows.map((c) => toCommentResponse(c, viewerId, isAdmin)),
        });
    } catch (err) {
        console.error("Get pin comments error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function getUserPins(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const params = profileIdSchema.safeParse(req.params);
    if (!params.success) {
        return res.status(400).json({ success: false, error: z.flattenError(params.error) });
    }
    const query = userPinsQuerySchema.safeParse(req.query);
    if (!query.success) {
        return res.status(400).json({ success: false, error: z.flattenError(query.error) });
    }

    const { profile_id } = params.data;
    const targetId = profile_id === "me" ? userId : profile_id;
    const { limit, offset, sort } = query.data;

    try {
        const rows = await prisma.pin.findMany({
            where: { AND: [{ user_id: targetId }, visiblePinsWhere(userId)] },
            select: pinSelect,
            orderBy: PIN_ORDER[sort],
            take: limit + 1,
            skip: offset,
        });

        return res.status(200).json({
            success: true,
            pins: rows.slice(0, limit),
            has_more: rows.length > limit,
        });
    } catch (err) {
        console.error("Get user pins error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

type PinScope = (typeof PIN_SCOPES)[number];

function scopeSql(scope: PinScope, viewerId: string): Prisma.Sql {
    switch (scope) {
        case "all":
            return Prisma.empty;
        case "mine":
            return Prisma.sql`AND p.user_id = ${viewerId}`;
        case "friends":
            return Prisma.sql`
                AND EXISTS (SELECT 1 FROM "UserFollowing" f WHERE f.follower_id = ${viewerId} AND f.followee_id = p.user_id)
                AND EXISTS (SELECT 1 FROM "UserFollowing" f WHERE f.follower_id = p.user_id AND f.followee_id = ${viewerId})
            `;
    }
}

export async function getPinsInBounds(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }
    const result = boundsPinSchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { minLat, minLon, maxLat, maxLon, limit, scope } = result.data;

    try {
        const rows = await prisma.$queryRaw<{ id: string }[]>`
            SELECT p.id
            FROM "Pin" p
            WHERE ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)
                  && ST_MakeEnvelope(${minLon}::float8, ${minLat}::float8,
                                     ${maxLon}::float8, ${maxLat}::float8, 4326)
              AND ${visiblePinsSql(viewerId)}
              ${scopeSql(scope, viewerId)}
            ORDER BY p.publish_date DESC
            LIMIT ${limit}::int
        `;

        if (rows.length === 0) {
            return res.status(200).json({ success: true, pins: [] });
        }

        const pins = await prisma.pin.findMany({
            where: { id: { in: rows.map((r) => r.id) } },
            select: pinSelect,
            orderBy: { publish_date: "desc" },
        });

        return res.status(200).json({ success: true, pins });
    } catch (err) {
        console.error("Get pins in bounds error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function getPin(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = pinIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const isAdmin = req.user?.role === "admin";

    try {
        const pin = await prisma.pin.findFirst({
            where: { AND: [{ id: result.data.id }, visiblePinsWhere(viewerId)] },
            select: {
                ...pinSelect,
                likes: { where: { user_id: viewerId }, select: { user_id: true } },
            },
        });

        if (!pin) {
            return res.status(404).json({ success: false, error: "Pin not found" });
        }

        const { likes, ...rest } = pin;
        return res.status(200).json({
            success: true,
            pin: {
                ...rest,
                liked_by_me: likes.length > 0,
                can_delete: isAdmin || rest.user.id === viewerId,
            },
        });
    } catch (err) {
        console.error("Get pin error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

type PinSort = (typeof PIN_SORTS)[number];

const PIN_ORDER: Record<PinSort, Prisma.PinOrderByWithRelationInput[]> = {
    newest:   [{ publish_date: "desc" }, { id: "asc" }],
    oldest:   [{ publish_date: "asc" }, { id: "asc" }],
    likes:    [{ likes: { _count: "desc" } }, { publish_date: "desc" }, { id: "asc" }],
    comments: [{ comments: { _count: "desc" } }, { publish_date: "desc" }, { id: "asc" }],
};