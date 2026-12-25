import { env } from "@/src/config/env";
import { storageUrl } from "./urls";

export type MapPinData = {
    id: string;
    lat: number;
    lon: number;
    trackName: string;
    artists: string[];
    coverUrl: string | null;
    author: { username: string; displayName: string | null };
    publishedAt: string;
    hue: number;
};

export type Bounds = {
    minLat: number;
    minLon: number;
    maxLat: number;
    maxLon: number;
};

type PinsResponse = {
    pins: {
        id: string;
        lat: number;
        lon: number;
        publish_date: string;
        hue: number;
        user: { display_name: string | null; user: { username: string } };
        track: {
            name: string;
            album: { cover_url: string | null };
            artists: { artist: { name: string } }[];
        };
    }[];
};

export type PinScope = "all" | "friends" | "mine";

export async function fetchPinsInBounds(bounds: Bounds, scope: PinScope, signal?: AbortSignal): Promise<MapPinData[]> {
    const params = new URLSearchParams({
        minLat: bounds.minLat.toFixed(6),
        minLon: bounds.minLon.toFixed(6),
        maxLat: bounds.maxLat.toFixed(6),
        maxLon: bounds.maxLon.toFixed(6),
        scope,
    });

    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins/in-bounds?${params}`, {
        signal,
        credentials: "include",
    });
    if (!res.ok) throw new Error(`Pins request failed: ${res.status}`);

    const data = (await res.json()) as PinsResponse;
    return data.pins.map((p) => ({
        id: p.id,
        lat: p.lat,
        lon: p.lon,
        trackName: p.track.name,
        artists: p.track.artists.map((a) => a.artist.name),
        coverUrl: p.track.album.cover_url,
        author: { username: p.user.user.username, displayName: p.user.display_name },
        publishedAt: p.publish_date,
        hue: p.hue,
    }));
}

export type PinVisibility = "public" | "friends" | "private";

export type CreatePinData = {
    deezerTrackId: number;
    lat: number;
    lon: number;
    description: string;
    visibility: PinVisibility;
    hue: number;
};

export type CreatePinResult =
    | { ok: true; pinId: string }
    | { ok: false; error: string };

type CreatePinResponse =
    | { success: true; pin: { id: string } }
    | { success: false; error: unknown };

export async function createPin(data: CreatePinData): Promise<CreatePinResult> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
                deezer_track_id: data.deezerTrackId,
                lat: data.lat,
                lon: data.lon,
                description: data.description,
                visibility: data.visibility,
                hue: data.hue,
            }),
        });

        const json: CreatePinResponse = await res.json();
        if (json.success) return { ok: true, pinId: json.pin.id };

        return {
            ok: false,
            error: typeof json.error === "string" ? json.error : "Some fields are invalid",
        };
    } catch {
        return { ok: false, error: "Couldn't reach the server. Check your connection." };
    }
}

export type PinDetails = {
    id: string;
    lat: number;
    lon: number;
    hue: number;
    description: string;
    publishedAt: string;
    visibility: PinVisibility;
    author: { username: string; displayName: string | null; avatarUrl: string | null };
    track: {
        title: string;
        deezerId: number | null;
        artists: string[];
        album: string;
        coverUrl: string | null;
    };
    likeCount: number;
    commentCount: number;
    likedByMe: boolean;
    canDelete: boolean;
};

export type ServerPinDetails = {
    id: string;
    lat: number;
    lon: number;
    hue: number;
    description: string;
    publish_date: string;
    visibility: PinVisibility;
    user: { display_name: string | null; avatar_key: string | null; user: { username: string } };
    track: {
        name: string;
        deezer_id: string | null;
        album: { name: string; cover_url: string | null };
        artists: { artist: { name: string } }[];
    };
    _count: { likes: number; comments: number };
    liked_by_me: boolean;
    can_delete?: boolean;
};

type PinDetailsResponse =
    | { success: true; pin: ServerPinDetails }
    | { success: false; error: unknown };

export class PinNotFoundError extends Error {
    constructor() {
        super("Pin not found");
        this.name = "PinNotFoundError";
    }
}

export function toPinDetails(p: ServerPinDetails): PinDetails {
    return {
        id: p.id,
        lat: p.lat,
        lon: p.lon,
        hue: p.hue,
        description: p.description,
        publishedAt: p.publish_date,
        visibility: p.visibility,
        author: {
            username: p.user.user.username,
            displayName: p.user.display_name,
            avatarUrl: storageUrl(p.user.avatar_key),
        },
        track: {
            title: p.track.name,
            deezerId: p.track.deezer_id ? Number(p.track.deezer_id) : null,
            artists: p.track.artists.map((a) => a.artist.name),
            album: p.track.album.name,
            coverUrl: p.track.album.cover_url,
        },
        likeCount: p._count.likes,
        commentCount: p._count.comments,
        likedByMe: p.liked_by_me,
        canDelete: p.can_delete ?? false,
    };
}

export async function fetchPinDetails(id: string, signal?: AbortSignal): Promise<PinDetails> {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins/${encodeURIComponent(id)}`, {
        signal,
        credentials: "include",
    });

    if (res.status === 404 || res.status === 400) throw new PinNotFoundError();

    const json: PinDetailsResponse = await res.json();
    if (!json.success) throw new Error("Couldn't load pin");
    return toPinDetails(json.pin);
}

export async function setPinLiked(id: string, liked: boolean): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins/${encodeURIComponent(id)}/like`, {
            method: liked ? "POST" : "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}

export type PinSummary = {
    id: string;
    trackTitle: string;
    artists: string[];
    coverUrl: string | null;
    publishedAt: string;
    likeCount: number;
    commentCount: number;
    lat: number;
    lon: number;
};

export type ServerPinSummary = {
    id: string;
    publish_date: string;
    track: {
        name: string;
        album: { cover_url: string | null };
        artists: { artist: { name: string } }[];
    };
    _count: { likes: number; comments: number };
    lat: number;
    lon: number;
};

export function toPinSummary(p: ServerPinSummary): PinSummary {
    return {
        id: p.id,
        trackTitle: p.track.name,
        artists: p.track.artists.map((a) => a.artist.name),
        coverUrl: p.track.album.cover_url,
        publishedAt: p.publish_date,
        likeCount: p._count.likes,
        commentCount: p._count.comments,
        lat: p.lat,
        lon: p.lon,
    };
}

export const REPORT_REASONS = ["spam", "offensive", "harassment", "explicit", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export async function reportPin(pinId: string, reason: ReportReason, details: string): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins/${encodeURIComponent(pinId)}/report`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason, details }),
        });
        return res.ok;
    } catch {
        return false;
    }
}

export async function deletePin(id: string): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/pins/${encodeURIComponent(id)}`, {
            method: "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}