import { useEffect, useRef } from "react";
import { markPinsSeen } from "@/src/api/feed";

const SEEN_AFTER_MS = 1000; // a card counts as seen after being active this long
const FLUSH_EVERY_MS = 5000; // send queued ids this often

export function useSeenTracker(activePinId: string | null) {
    const queueRef = useRef(new Set<string>());

    // mark the active card once it stays on screen long enough
    useEffect(() => {
        if (activePinId === null) return;
        const timer = setTimeout(() => queueRef.current.add(activePinId), SEEN_AFTER_MS);
        return () => clearTimeout(timer);
    }, [activePinId]);

    // send the queue in batches: periodically, when the page hides, and when leaving the feed
    useEffect(() => {
        const queue = queueRef.current;

        function flush() {
            if (queue.size === 0) return;
            const pinIds = [...queue];
            queue.clear();
            markPinsSeen(pinIds);
        }

        function handleVisibility() {
            if (document.visibilityState === "hidden") flush();
        }

        const interval = setInterval(flush, FLUSH_EVERY_MS);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            clearInterval(interval);
            document.removeEventListener("visibilitychange", handleVisibility);
            flush();
        };
    }, []);
}