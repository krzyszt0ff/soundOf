import { Request, Response } from "express";
import * as deezer from "../services/deezerService.js";
import * as z from 'zod';
import { trackSearchSchema, deezerTrackIdSchema } from "../schemas/trackSchemas.js"
import { prisma } from "../lib/prisma.js";
import { resizeDeezerCover } from "../services/deezerService.js";
import type { Prisma } from "../generated/prisma/client.js";
import { previewDropXp } from "../services/xp.js";

export async function searchTracks(req: Request, res: Response) {
    const result = trackSearchSchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        const { q, limit, index } = result.data;
        const page = await deezer.searchTracks(q, limit, index);

        const tracks = page.data.map((t): TrackResponse => ({
            deezer_id: t.id,
            title: t.title,
            artist: t.artist.name,
            album: t.album.title,
            cover_small: t.album.cover_small ?? null,
            cover_medium: t.album.cover_medium ?? null,
            duration_s: t.duration,
        }));

        return res.status(200).json({ success: true, tracks });
    } catch (err) {
        console.error("Deezer search error:", err);
        return res.status(502).json({ success: false, error: "Music provider unavailable" });
    }
}

export async function getTrackPreview(req: Request, res: Response) {
    const result = deezerTrackIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { deezerId } = result.data;

    try {
        const track = await deezer.getTrack(deezerId);

        if (!track.preview) {
            return res.status(404).json({ success: false, error: "No preview available for this track" });
        }

                return res.status(200).json({ success: true, preview: track.preview });
    } catch (err) {
         if (err instanceof deezer.DeezerError && err.code === 800) {
            return res.status(404).json({ success: false, error: "Track not found" });
        }
        console.error("Deezer preview error:", err);
        return res.status(502).json({ success: false, error: "Music provider unavailable" });
    }
}

type TrackResponse = {
    deezer_id: number;
    title: string;
    artist: string;
    album: string;
    cover_small: string | null;
    cover_medium: string | null;
    duration_s: number;
};

const RECENT_LIMIT = 8;

const recentTrackSelect = {
    id: true,
    name: true,
    deezer_id: true,
    duration_in_s: true,
    album: { select: { name: true, cover_url: true } },
    artists: {
        orderBy: { position: "asc" },
        select: { artist: { select: { name: true } } },
    },
} satisfies Prisma.TrackSelect;

export async function getRecentTracks(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    try {
        const groups = await prisma.pin.groupBy({
            by: ["track_id"],
            where: { user_id: userId },
            _max: { publish_date: true },
            orderBy: { _max: { publish_date: "desc" } },
            take: RECENT_LIMIT,
        });

        if (groups.length === 0) {
            return res.status(200).json({ success: true, tracks: [] });
        }

        const rows = await prisma.track.findMany({
            where: { id: { in: groups.map((g) => g.track_id) }, deezer_id: { not: null } },
            select: recentTrackSelect,
        });

        const byId = new Map(rows.map((t) => [t.id, t]));
        const tracks = groups
            .map((g) => byId.get(g.track_id))
            .filter((t) => t !== undefined)
            .map((t): TrackResponse => ({
                deezer_id: Number(t.deezer_id), // null odfiltrowany w where
                title: t.name,
                artist: t.artists.map((a) => a.artist.name).join(", "),
                album: t.album.name,
                cover_small: resizeDeezerCover(t.album.cover_url, 56),
                cover_medium: resizeDeezerCover(t.album.cover_url, 250),
                duration_s: t.duration_in_s,
            }));

        return res.status(200).json({ success: true, tracks });
    } catch (err) {
        console.error("Get recent tracks error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function streamTrackPreview(req: Request, res: Response) {
    const result = deezerTrackIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        const track = await deezer.getTrack(result.data.deezerId);
        if (!track.preview) {
            return res.status(404).json({ success: false, error: "No preview available for this track" });
        }

        res.set("Cache-Control", "no-store");
        return res.redirect(302, track.preview);
    } catch (err) {
        if (err instanceof deezer.DeezerError && err.code === 800) {
            return res.status(404).json({ success: false, error: "Track not found" });
        }
        console.error("Deezer preview stream error:", err);
        return res.status(502).json({ success: false, error: "Music provider unavailable" });
    }
}

export async function getTrackDropXp(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = deezerTrackIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        const preview = await previewDropXp(userId, result.data.deezerId);
        return res.status(200).json({ success: true, preview });
    } catch (err) {
        console.error("Drop XP preview error:", err);
        return res.status(500).json({ success: false, error: "Couldn't estimate XP" });
    }
}