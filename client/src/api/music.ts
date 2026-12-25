import { env } from "@/src/config/env";

export const SEARCH_LIMIT = 10;

export type TrackResult = {
    deezerId: number;
    title: string;
    artist: string;
    album: string;
    coverSmall: string | null;
    coverMedium: string | null;
    durationS: number;
};

type ServerTrack = {
    deezer_id: number;
    title: string;
    artist: string;
    album: string;
    cover_small: string | null;
    cover_medium: string | null;
    duration_s: number;
};

type TracksResponse =
    | { success: true; tracks: ServerTrack[] }
    | { success: false; error: unknown };

function toTrackResult(t: ServerTrack): TrackResult {
    return {
        deezerId: t.deezer_id,
        title: t.title,
        artist: t.artist,
        album: t.album,
        coverSmall: t.cover_small,
        coverMedium: t.cover_medium,
        durationS: t.duration_s,
    };
}

export async function searchTracks(query: string, signal?: AbortSignal): Promise<TrackResult[]> {
    const params = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT) });
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/music/search/tracks?${params}`, {
        signal,
        credentials: "include",
    });

    const json: TracksResponse = await res.json();
    if (!json.success) throw new Error("Track search failed");
    return json.tracks.map(toTrackResult);
}

export async function fetchRecentTracks(signal?: AbortSignal): Promise<TrackResult[]> {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/music/tracks/recent`, {
        signal,
        credentials: "include",
    });

    const json: TracksResponse = await res.json();
    if (!json.success) throw new Error("Couldn't load recent tracks");
    return json.tracks.map(toTrackResult);
}

export function previewAudioUrl(deezerId: number): string {
    return `${env.NEXT_PUBLIC_SERVER_URL}/api/music/tracks/${deezerId}/preview/audio`;
}

export type DropXpStatus = "ok" | "already_earned" | "daily_limit";

export type DropXpPreview = {
    nicheScore: number;
    xp: number;
    status: DropXpStatus;
};

type ServerDropXpPreview = {
    niche_score: number;
    xp: number;
    status: DropXpStatus;
};

export async function fetchDropXpPreview(deezerId: number, signal?: AbortSignal): Promise<DropXpPreview> {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/music/tracks/${deezerId}/xp`, {
        signal,
        credentials: "include",
    });
    if (!res.ok) throw new Error(`XP preview failed: ${res.status}`);

    const { preview } = (await res.json()) as { preview: ServerDropXpPreview };
    return { nicheScore: preview.niche_score, xp: preview.xp, status: preview.status };
}