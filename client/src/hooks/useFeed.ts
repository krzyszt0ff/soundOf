import { useEffect, useState } from "react";
import { fetchFeed, type FeedPin, type FeedQuery } from "@/src/api/feed";
import { DEFAULT_CENTER } from "@/src/config/map";
import { useGeolocation, type GeoState } from "./useGeolocation";

const FEED_PAGE_SIZE = 2;
const NO_PINS: FeedPin[] = [];

export type FeedOrigin = {
    lat: number;
    lon: number;
    source: "device" | "fallback";
};

type FeedState = {
    origin: FeedOrigin;
    includeSeen: boolean;
    pins: FeedPin[];
    next: FeedQuery | null;    // what to request when more pins are needed, null = end of the feed
    pending: FeedQuery | null; // the request being fetched right now
    error: boolean;
};

export type FeedStatus = "locating" | "loading" | "error" | "idle";

function resolveOrigin(geo: GeoState): FeedOrigin | null {
    switch (geo.status) {
        case "locating":
            return null;
        case "ready":
            return { lat: geo.position.lat, lon: geo.position.lng, source: "device" };
        default:
            return { lat: DEFAULT_CENTER[0], lon: DEFAULT_CENTER[1], source: "fallback" };
    }
}

function startFeed(origin: FeedOrigin, includeSeen: boolean): FeedState {
    const first: FeedQuery = { lat: origin.lat, lon: origin.lon, includeSeen };
    return { origin, includeSeen, pins: [], next: first, pending: first, error: false };
}

function feedStatus(feed: FeedState | null): FeedStatus {
    if (feed === null) return "locating";
    if (feed.pending) return "loading";
    return feed.error ? "error" : "idle";
}

export function useFeed() {
    const geo = useGeolocation();
    const [feed, setFeed] = useState<FeedState | null>(null);

    // freeze the origin the first time it's known
    if (feed === null) {
        const origin = resolveOrigin(geo);
        if (origin) setFeed(startFeed(origin, false));
    }

    const pending = feed?.pending ?? null;

    useEffect(() => {
        if (!pending) return;

        const controller = new AbortController();

        fetchFeed(pending, { limit: FEED_PAGE_SIZE, signal: controller.signal })
            .then((page) => {
                setFeed((f) => {
                    if (!f || f.pending !== pending) return f; // an answer to an old request
                    const known = new Set(f.pins.map((p) => p.id));
                    return {
                        ...f,
                        pins: [...f.pins, ...page.pins.filter((p) => !known.has(p.id))],
                        next: page.nextCursor ? { cursor: page.nextCursor } : null,
                        pending: null,
                    };
                });
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setFeed((f) => (f && f.pending === pending ? { ...f, pending: null, error: true } : f));
            });

        return () => controller.abort();
    }, [pending]);

    function loadMore() {
        setFeed((f) => (f && f.next && !f.pending ? { ...f, pending: f.next, error: false } : f));
    }

    function restart(includeSeen: boolean) {
        setFeed((f) => f && startFeed(f.origin, includeSeen));
    }

    function updatePin(pinId: string, update: (pin: FeedPin) => FeedPin) {
        setFeed((f) => f && { ...f, pins: f.pins.map((p) => (p.id === pinId ? update(p) : p)) });
    }

    function removePin(pinId: string) {
        setFeed((f) => f && { ...f, pins: f.pins.filter((p) => p.id !== pinId) });
    }

    return {
        status: feedStatus(feed),
        pins: feed?.pins ?? NO_PINS,
        hasMore: feed !== null && feed.next !== null,
        includeSeen: feed?.includeSeen ?? false,
        originSource: feed?.origin.source ?? null,
        loadMore,
        restart,
        updatePin,
        removePin
    };
}