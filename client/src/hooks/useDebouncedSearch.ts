import { useEffect, useState } from "react";

const DEBOUNCE_MS = 350;
export const MIN_QUERY_LENGTH = 2;

export type SearchStatus = "idle" | "loading" | "error" | "done";

type SearchResult<T> = {
    query: string;
    results: T[];
    failed: boolean;
};

function normalize(text: string) {
    return text.trim().replace(/\s+/g, " ");
}

export function useDebouncedSearch<T>(
    input: string,
    search: (query: string, signal: AbortSignal) => Promise<T[]>,
) {
    const [query, setQuery] = useState("");
    const [result, setResult] = useState<SearchResult<T> | null>(null);

    useEffect(() => {
        const id = setTimeout(() => setQuery(normalize(input)), DEBOUNCE_MS);
        return () => clearTimeout(id);
    }, [input]);

    useEffect(() => {
        if (query.length < MIN_QUERY_LENGTH) return;

        const controller = new AbortController();
        search(query, controller.signal)
            .then((results) => setResult({ query, results, failed: false }))
            .catch(() => {
                if (!controller.signal.aborted) setResult({ query, results: [], failed: true });
            });

        return () => controller.abort();
    }, [query, search]);

    const typed = normalize(input);
    const active = typed.length >= MIN_QUERY_LENGTH;
    const upToDate = result?.query === query && query === typed;

    let status: SearchStatus;
    if (!active) status = "idle";
    else if (!upToDate) status = "loading";
    else status = result?.failed ? "error" : "done";

    return {
        status,
        results: active ? (result?.results ?? []) : [],
        searchNow: () => setQuery(typed),
    };
}