import { prisma } from "../lib/prisma.js";
import * as deezer from "./deezerService.js";

const FANS_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // fan counts change slowly, a month-old one is fine
const FAMOUS_FANS_LOG = 7; // 10 million fans (log10 = 7) or more counts as not niche at all

// logarithmic score based on a number of Deezer fans
// 1 - niche, unpopular; 0 - famous
export function nicheScore(fans: number): number {
    const score = 1 - Math.log10(fans + 1) / FAMOUS_FANS_LOG;
    return Math.min(1, Math.max(0, score));
}

function isFresh(updatedAt: Date | null): boolean {
    return updatedAt !== null && Date.now() - updatedAt.getTime() < FANS_MAX_AGE_MS;
}

// fan count of a Deezer artist: our stored count while it's fresh, otherwise asked from Deezer.
// also works for artists we haven't imported yet, which the drop-form preview needs
async function fansOfDeezerArtist(deezerArtistId: number): Promise<number | null> {
    const stored = await prisma.artist.findUnique({
        where: { deezer_id: String(deezerArtistId) },
        select: { id: true, fans: true, fans_updated_at: true },
    });
    if (stored && stored.fans !== null && isFresh(stored.fans_updated_at)) return stored.fans;

    try {
        const { nb_fan } = await deezer.getArtist(deezerArtistId);
        if (stored) {
            await prisma.artist.update({
                where: { id: stored.id },
                data: { fans: nb_fan, fans_updated_at: new Date() },
            });
        }
        return nb_fan;
    } catch (err) {
        console.error("Artist fans refresh failed:", err);
        return stored?.fans ?? null; // a stale count beats none
    }
}

// how niche a Deezer track's main artist is. The main artist is picked exactly like
// ensureTrackFromDeezer picks it, so the preview and the saved pin always agree
export async function nicheScoreOfDeezerTrack(deezerTrackId: number): Promise<number> {
    try {
        const track = await deezer.getTrack(deezerTrackId);
        const mainArtist = track.contributors?.[0] ?? track.artist;
        const fans = await fansOfDeezerArtist(mainArtist.id);
        // unknown popularity earns no bonus, so missing data can't become a way to farm XP
        return fans === null ? 0 : nicheScore(fans);
    } catch (err) {
        console.error("Niche score failed:", err);
        return 0;
    }
}