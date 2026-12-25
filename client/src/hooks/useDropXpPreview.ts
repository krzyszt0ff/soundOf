import { useEffect, useState } from "react";
import { fetchDropXpPreview, type DropXpPreview } from "@/src/api/music";

export type XpPreviewState =
    | { status: "idle" }
    | { status: "loading" }
    | { status: "error" }
    | { status: "ready"; preview: DropXpPreview };

// remembers which track a result belongs to, so a new track never shows the old track's XP
type Result = { deezerId: number; preview: DropXpPreview | null }; // null: request failed

export function useDropXpPreview(deezerId: number | null): XpPreviewState {
    const [result, setResult] = useState<Result | null>(null);

    useEffect(() => {
        if (deezerId === null) return;

        const controller = new AbortController();
        fetchDropXpPreview(deezerId, controller.signal)
            .then((preview) => setResult({ deezerId, preview }))
            .catch(() => {
                if (!controller.signal.aborted) setResult({ deezerId, preview: null });
            });

        return () => controller.abort();
    }, [deezerId]);

    if (deezerId === null) return { status: "idle" };
    if (result?.deezerId !== deezerId) return { status: "loading" };
    return result.preview ? { status: "ready", preview: result.preview } : { status: "error" };
}