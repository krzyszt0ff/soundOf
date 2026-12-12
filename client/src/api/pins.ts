import { env } from "@/src/config/env";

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

export async function fetchPinsInBounds(bounds: Bounds, signal?: AbortSignal): Promise<MapPinData[]> {
    const params = new URLSearchParams({
        minLat: bounds.minLat.toFixed(6),
        minLon: bounds.minLon.toFixed(6),
        maxLat: bounds.maxLat.toFixed(6),
        maxLon: bounds.maxLon.toFixed(6),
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