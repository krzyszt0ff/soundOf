const DEEZER_BASE_URL = "https://api.deezer.com";
const CACHE_TTL_MS = 5 * 60 * 1000;

const cache = new Map<string, {data: unknown; expires: number }>();

export class DeezerError extends Error {
    code?: number;
    constructor(message: string, code?: number) {
        super(message);
        this.name = "DeezerError";
        this.code = code;
    }
}

export interface DeezerArtist {
    id: number;
    name: string;
    nb_fan: number;
}

export interface DeezerArtistRef {
    id: number;
    name: string;
}

export interface DeezerTrack {
    id: number;
    title: string;
    duration: number;          // seconds
    track_position: number;
    contributors?: DeezerArtistRef[]; // features on a track
    artist: DeezerArtistRef;
    album: { id: number };
    preview: string;
}

export interface DeezerAlbum {
    id: number;
    title: string;
    release_date: string;      // YYYY-MM-DD
    cover_xl?: string;
    contributors?: DeezerArtistRef[]; // features on an album
    artist: DeezerArtistRef;
}

export interface DeezerSearchTrack {
    id: number;
    title: string;
    duration: number;
    artist: DeezerArtistRef;
    album: { id: number; title: string; cover_small?: string; cover_medium?: string };
}

export interface DeezerPage<T> {
    data: T[];
    total: number;
    next?: string;
}

const MAX_CACHE_ENTRIES = 500;

function cacheGet(key: string) {
    const entry = cache.get(key);
    if (!entry) return undefined;
    cache.delete(key);
    if (entry.expires <= Date.now()) return undefined;
    cache.set(key, entry);
    return entry;
}

function cacheSet(key: string, data: unknown) {
    if (cache.size >= MAX_CACHE_ENTRIES) {
        const oldest = cache.keys().next().value;
        if (oldest !== undefined) cache.delete(oldest);
    }
    cache.set(key, { data, expires: Date.now() + CACHE_TTL_MS });
}

async function deezerGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T>{
    const url = new URL(path, DEEZER_BASE_URL);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));

    const key = url.toString();
    const cached = cacheGet(key);
    if (cached) return cached.data as T;

    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new DeezerError(`Deezer responded with ${res.status}`);

    const data = await res.json();
    if (data?.error) throw new DeezerError(`Deezer error: ${data.error.message ?? "unknown"}`, data.error.code);

    cacheSet(key, data);
    return data as T;
}

const normalizeQuery = (q: string) => q.trim().toLowerCase().replace(/\s+/g, " ");

export const searchTracks = (q: string, limit = 25, index = 0) =>
    deezerGet<DeezerPage<DeezerSearchTrack>>("/search/track", { q: normalizeQuery(q), limit, index });

export const searchArtists = (q: string, limit = 25, index = 0) =>
    deezerGet("/search/artist", { q, limit, index });

export const getArtist = (id: number) => deezerGet<DeezerArtist>(`/artist/${id}`);
export const getArtistAlbums = (id: number) => deezerGet(`/artist/${id}/albums`);
export const getAlbum = (id: number) => deezerGet<DeezerAlbum>(`/album/${id}`);
export const getTrack = (id: number) => deezerGet<DeezerTrack>(`/track/${id}`);

export function resizeDeezerCover(url: string | null, size: number): string | null {
    return url?.replace(/\/\d+x\d+-/, `/${size}x${size}-`) ?? null;
}