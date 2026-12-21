import { useEffect, useRef, useState } from "react";
import type { FeedPin } from "@/src/api/feed";
import { previewAudioUrl } from "@/src/api/music";
import type { PreviewStatus } from "./useAudioPreview";

function isNotAllowed(err: unknown): boolean {
    return err instanceof DOMException && err.name === "NotAllowedError";
}

export function useFeedPlayer(activePin: FeedPin | null) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const loadedPinRef = useRef<string | null>(null);
    const [unlocked, setUnlocked] = useState(false);
    const [status, setStatus] = useState<PreviewStatus>("idle");

    const activeId = activePin?.id ?? null;
    const activeDeezerId = activePin?.track.deezerId ?? null;

    // one <audio> for the whole feed: iOS unlocks a specific element, not the whole page
    useEffect(() => {
        const audio = new Audio();
        audio.preload = "auto";
        audio.loop = true;
        audioRef.current = audio;

        const listeners = new AbortController();
        const options = { signal: listeners.signal };

        audio.addEventListener("loadstart", () => setStatus("loading"), options);
        audio.addEventListener("waiting", () => setStatus("loading"), options);
        audio.addEventListener("playing", () => setStatus("playing"), options);
        audio.addEventListener("pause", () => setStatus((s) => (s === "error" ? s : "paused")), options);
        audio.addEventListener("error", () => setStatus("error"), options);

        return () => {
            listeners.abort();
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
            audioRef.current = null;
            loadedPinRef.current = null;
        };
    }, []);

    // once the user opted in, the audio follows the active card
    useEffect(() => {
        const audio = audioRef.current;
        if (!audio || !unlocked) return;

        if (activeId === null || activeDeezerId === null) {
            audio.pause();
            return;
        }

        if (loadedPinRef.current !== activeId) {
            loadedPinRef.current = activeId;
            audio.src = previewAudioUrl(activeDeezerId);
        }

        audio.play().catch((err: unknown) => {
            if (isNotAllowed(err)) setUnlocked(false);
        });
    }, [activeId, activeDeezerId, unlocked]);

    // pause in a background tab, resume when the user comes back
    useEffect(() => {
        let resume = false;

        function handleVisibility() {
            const audio = audioRef.current;
            if (!audio) return;

            if (document.hidden) {
                resume = !audio.paused;
                audio.pause();
            } else if (resume) {
                resume = false;
                audio.play().catch(() => {});
            }
        }

        document.addEventListener("visibilitychange", handleVisibility);
        return () => document.removeEventListener("visibilitychange", handleVisibility);
    }, []);

    function toggle() {
        const audio = audioRef.current;
        if (!audio || activeId === null || activeDeezerId === null) return;

        const loaded = loadedPinRef.current === activeId;
        if (unlocked && loaded && !audio.paused) {
            audio.pause();
            return;
        }

        if (!loaded || status === "error") {
            loadedPinRef.current = activeId;
            audio.src = previewAudioUrl(activeDeezerId);
        }

        // play() must happen right here, inside the tap, with nothing awaited before it
        audio.play().catch((err: unknown) => {
            if (isNotAllowed(err)) setUnlocked(false);
        });
        setUnlocked(true);
    }

    return {
        playback: unlocked ? status : ("locked" as const),
        toggle,
    };
}