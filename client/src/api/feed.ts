import { env } from "@/src/config/env";
import { toPinDetails, type PinDetails, type ServerPinDetails } from "./pins";

export type FeedPin = PinDetails & { distanceM: number };

export type FeedQuery = 
    | { cursor: string }
    | { lat: number; lon: number; includeSeen: boolean };

export type FeedPage = {
    pins: FeedPin[];
    nextCursor: string | null;
}

type ServerFeedPin = ServerPinDetails & { distance_m: number };

type FeedResponse = 
    | { success: true; pins: ServerFeedPin[]; next_cursor: string | null }
    | { success: false; error: unknown };

type FetchFeedOptions = {
    limit?: number;
    signal?: AbortSignal;
}

function feedParams(query: FeedQuery, limit?: number): URLSearchParams {
    const params =
        "cursor" in query
            ? new URLSearchParams({ cursor: query.cursor })
            : new URLSearchParams({
                lat: query.lat.toFixed(6),
                lon: query.lon.toFixed(6),
                include_seen: String(query.includeSeen),
            });
    
    if (limit !== undefined) params.set("limit", String(limit));
    return params;
}

export async function fetchFeed(query: FeedQuery, { limit, signal }: FetchFeedOptions = {}): Promise<FeedPage> {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/feed?${feedParams(query, limit)}`, {
        signal,
        credentials: "include",
    });

    const json: FeedResponse = await res.json();
    if (!json.success) throw new Error("Couldn't load the feed");

    return {
        pins: json.pins.map((p) => ({ ...toPinDetails(p), distanceM: p.distance_m })),
        nextCursor: json.next_cursor,
    };
}