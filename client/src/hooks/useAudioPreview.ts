import { useEffect, useRef, useState } from "react";
import { previewAudioUrl } from "@/src/api/music";

export type PreviewStatus = "idle" | "loading" | "playing" | "paused" | "error";

export function useAudioPreview(deezerId: number | null) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [status, setStatus] = useState<PreviewStatus>("idle");

    useEffect(() => {
        const audio = new Audio();
        audio.preload = "none";
        audioRef.current = audio;

        const listeners = new AbortController();
        const options = { signal: listeners.signal };

        audio.addEventListener("playing", () => setStatus("playing"), options);
        audio.addEventListener("waiting", () => setStatus("loading"), options);
        audio.addEventListener("pause", () => setStatus((s) => (s === "error" ? s : "paused")), options);
        audio.addEventListener("ended", () => {
            audio.currentTime = 0;
            setStatus("idle");
        }, options);
        audio.addEventListener("error", () => setStatus("error"), options);

        return () => {
            listeners.abort();
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
            audioRef.current = null;
        };
    }, []);

    function toggle() {
        const audio = audioRef.current;
        if (!audio || deezerId === null) return;

        if (!audio.paused) {
            audio.pause();
            return;
        }

        if (!audio.src || status === "error") {
            audio.src = previewAudioUrl(deezerId);
        }

        setStatus("loading");
        audio.play().catch((err) => {
            if (err instanceof DOMException && err.name === "AbortError") return;
            setStatus("error");
        });
    }

    return { status, toggle };
}