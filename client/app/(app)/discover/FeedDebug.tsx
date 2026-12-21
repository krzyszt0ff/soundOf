//TEMPORARY FILE, USED FOR TESTING
"use client";

import { Button } from "@/src/components/atoms/Button/Button";
import { useFeed } from "@/src/hooks/useFeed";

export function FeedDebug() {
    const { status, pins, hasMore, includeSeen, originSource, loadMore, restart } = useFeed();

    return (
        <div style={{ padding: "1rem", display: "grid", gap: "0.75rem" }}>
            <p>
                status: {status} · origin: {originSource ?? "—"} · include seen: {String(includeSeen)}
            </p>
            <ol>
                {pins.map((pin) => (
                    <li key={pin.id}>
                        {pin.track.title} ({pin.track.artists.join(", ")}) · {pin.distanceM} m · @{pin.author.username}
                    </li>
                ))}
            </ol>
            {hasMore && (
                <Button size="sm" variant="secondary" disabled={status === "loading"} onClick={loadMore}>
                    load more
                </Button>
            )}
            {!hasMore && status === "idle" && (
                <Button size="sm" variant="secondary" onClick={() => restart(true)}>
                    show seen again
                </Button>
            )}
            {status === "error" && (
                <Button size="sm" variant="secondary" onClick={loadMore}>
                    try again
                </Button>
            )}
        </div>
    );
}