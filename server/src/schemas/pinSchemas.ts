import * as z from 'zod';
import { PinVisibility, ReportReason } from "../generated/prisma/enums.js";
import { paginationQuerySchema } from "./profileSchemas.js";

export const createPinSchema = z.object({
    deezer_track_id: z.coerce.number().int().positive(),
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
    description: z.string().trim().max(500).default(""),
    visibility: z.enum(PinVisibility).default("public"),
    hue: z.number().int().min(0).max(359).default(135),
});

export type CreatePinInput = z.infer<typeof createPinSchema>;

export const nearbyPinSchema = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lon: z.coerce.number().min(-180).max(180),
    // radius in meters, from 1m to 100 km, default at 2 km
    radius: z.coerce.number().int().min(1).max(100_000).default(2_000),
    // max number of pins returned
    limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const pinIdSchema = z.object({
    id: z.uuid(),
})

export const commentParamsSchema = pinIdSchema.extend({
    commentId: z.uuid(),
});

export const pinCommentSchema = z.object({
    comment: z.string().trim().min(1).max(500),
})

export const PIN_SCOPES = ["all", "friends", "mine"] as const;

export const boundsPinSchema = z.object({
    minLat: z.coerce.number().min(-90).max(90),
    minLon: z.coerce.number().min(-180).max(180),
    maxLat: z.coerce.number().min(-90).max(90),
    maxLon: z.coerce.number().min(-180).max(180),
    limit: z.coerce.number().int().min(1).max(300).default(200),
    scope: z.enum(PIN_SCOPES).default("all"),
}).refine(
    (b) => b.minLat <= b.maxLat && b.minLon <= b.maxLon,
    { message: "Invalid bounds" },
);

export const PIN_SORTS = ["newest", "oldest", "likes", "comments"] as const;

export const userPinsQuerySchema = paginationQuerySchema.extend({
    sort: z.enum(PIN_SORTS).default("newest"),
});

export const reportPinSchema = z.object({
    reason: z.enum(ReportReason),
    details: z.string().trim().max(500).optional().transform((value) => value || null),
});