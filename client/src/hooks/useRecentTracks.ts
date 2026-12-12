import { useEffect, useState } from "react";
import { fetchRecentTracks, type TrackResult } from "@/src/api/music";

export function useRecentTracks() {
    const [tracks, setTracks] = useState<TrackResult[]>([]);

    useEffect(() => {
        const controller = new AbortController();
        fetchRecentTracks(controller.signal)
            .then(setTracks)
            .catch(() => {
            });
        return () => controller.abort();
    }, []);

    return tracks;
}