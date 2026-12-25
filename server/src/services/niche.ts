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

// fan count of the track's main artist, fetched from Deezer when ours is missing or stale
async function mainArtistFans(trackId: string): Promise<number | null> {
    const link = await prisma.trackArtist.findUnique({
        where: { track_id_position: { track_id: trackId, position: 0 } },
        select: { artist: { select: { id: true, deezer_id: true, fans: true, fans_updated_at: true } } },
    });
    const artist = link?.artist;
    if (!artist) return null;

    const fresh =
        artist.fans_updated_at !== null && Date.now() - artist.fans_updated_at.getTime() < FANS_MAX_AGE_MS;
    if (artist.fans !== null && fresh) return artist.fans;
    if (!artist.deezer_id) return artist.fans;

    try {
        const { nb_fan } = await deezer.getArtist(Number(artist.deezer_id));
        await prisma.artist.update({
            where: { id: artist.id },
            data: { fans: nb_fan, fans_updated_at: new Date() },
        });
        return nb_fan;
    } catch (err) {
        console.error("Artist fans refresh failed:", err);
        return artist.fans;
    }
}

export async function trackNicheScore(trackId: string): Promise<number> {
    const fans = await mainArtistFans(trackId);
    return fans === null ? 0 : nicheScore(fans);
}