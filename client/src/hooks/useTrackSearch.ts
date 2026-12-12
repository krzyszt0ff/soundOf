import { useEffect, useState } from "react";
import { searchTracks, type TrackResult } from "@/src/api/music";

const DEBOUNCE_MS = 350;
export const MIN_QUERY_LENGTH = 2;

export type SearchStatus = "idle" | "loading" | "error" | "done";

type SearchResult = {
    query: string;
    tracks: TrackResult[];
    failed: boolean;
};

function normalize(text: string) {
    return text.trim().replace(/\s+/g, " ");
}

export function useTrackSearch(input: string) {
    const [query, setQuery] = useState("");
    const [result, setResult] = useState<SearchResult | null>(null);

    useEffect(() => {
        const id = setTimeout(() => setQuery(normalize(input)), DEBOUNCE_MS );
        return () => clearTimeout(id);
    }, [input]);

    useEffect(() => {
        if (query.length < MIN_QUERY_LENGTH) return;

        const controller = new AbortController();
        searchTracks(query, controller.signal)
            .then((tracks) => setResult({ query, tracks, failed: false }))
            .catch(() => {
                if (!controller.signal.aborted) setResult({ query, tracks: [], failed: true });
            });
        
        return () => controller.abort();
    }, [query]);

    const typed = normalize(input);
    const active = typed.length >= MIN_QUERY_LENGTH;
    const upToDate = result?.query === query && query === typed;

    let status: SearchStatus;
    if (!active) status = "idle";
    else if (!upToDate) status = "loading";
    else status = result?.failed ? "error" : "done";

    return {
        status,
        tracks: active ? (result?.tracks ?? []) : [],
        searchNow: () => setQuery(typed),
    };
}