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

const SEEN_BATCH_LIMIT = 100; // same limit as markSeenSchema on the server

export function markPinsSeen(pinIds: string[]): void {
    for (let i = 0; i < pinIds.length; i += SEEN_BATCH_LIMIT) {
        void fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/feed/seen`, {
            method: "POST",
            credentials: "include",
            keepalive: true,
            headers: { "Content-Type": "text/plain;charset=UTF-8" },
            body: JSON.stringify({ pin_ids: pinIds.slice(i, i + SEEN_BATCH_LIMIT) }),
        }).catch(() => {
            // best effort: a lost batch only means these pins may show up again later
        });
    }
}

export async function dismissPin(pinId: string): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/feed/dismiss`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pin_id: pinId }),
        });
        return res.ok;
    } catch {
        return false;
    }
}