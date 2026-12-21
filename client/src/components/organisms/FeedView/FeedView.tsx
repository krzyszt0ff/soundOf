"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { FeedPin } from "@/src/api/feed";
import { Button } from "@/src/components/atoms/Button/Button";
import { useFeed } from "@/src/hooks/useFeed";
import { FeedCard } from "./FeedCard";
import { useFeedPlayer } from "@/src/hooks/useFeedPlayer";
import { useSeenTracker } from "@/src/hooks/useSeenTracker";
import styles from "./feedView.module.css";

const ACTIVE_RATIO = 0.6; // a slide is active when 60% of it is visible
const PRELOAD_AHEAD = 3; // fetch the next page this many cards before the end
const END_SLIDE = "end";

type Feed = ReturnType<typeof useFeed>;

function resolveActivePin(pins: FeedPin[], activeSlide: string | null): string | null {
    if (activeSlide === END_SLIDE) return null;
    if (activeSlide && pins.some((p) => p.id === activeSlide)) return activeSlide;
    return pins[0]?.id ?? null;
}

export function FeedView() {
    const feed = useFeed();
    const { pins, status, hasMore, loadMore } = feed;
    const scrollerRef = useRef<HTMLDivElement>(null);
    const [activeSlide, setActiveSlide] = useState<string | null>(null);

    const activePinId = resolveActivePin(pins, activeSlide);
    const activePin = pins.find((p) => p.id === activePinId) ?? null;
    const player = useFeedPlayer(activePin);
    useSeenTracker(activePinId);
    const showEnd = pins.length === 0 || status === "error" || !hasMore;

    const onSlideActive = useEffectEvent((slideId: string) => {
        setActiveSlide(slideId);
        if (slideId === END_SLIDE || !hasMore) return;

        const index = pins.findIndex((p) => p.id === slideId);
        if (index >= pins.length - PRELOAD_AHEAD) loadMore();
    });

    useEffect(() => {
        const scroller = scrollerRef.current;
        if (!scroller) return;

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.intersectionRatio < ACTIVE_RATIO) continue;
                    const slideId = entry.target.getAttribute("data-slide-id");
                    if (slideId) onSlideActive(slideId);
                }
            },
            { root: scroller, threshold: ACTIVE_RATIO },
        );

        for (const slide of scroller.querySelectorAll("[data-slide-id]")) observer.observe(slide);
        return () => observer.disconnect();
    }, [pins, showEnd]);

    return (
        <div className={styles.root}>
            {feed.originSource === "fallback" && (
                <p className={styles.notice}>Location unavailable, showing pins around Białystok.</p>
            )}

            <div
                ref={scrollerRef}
                className={styles.scroller}
                role="feed"
                aria-busy={status === "loading" || status === "locating"}
                aria-label="Pins near you"
            >
                {pins.map((pin, index) => (
                    <div
                        key={pin.id}
                        className={styles.slide}
                        data-slide-id={pin.id}
                        data-active={pin.id === activePinId}
                    >
                        <FeedCard
                            pin={pin}
                            position={index + 1}
                            setSize={hasMore ? -1 : pins.length}
                            eager={index === 0}
                            playback={pin.id === activePinId ? player.playback : "idle"}
                            onTogglePlay={pin.id === activePinId ? player.toggle : undefined}
                        />
                    </div>
                ))}

                {showEnd && (
                    <div className={styles.slide} data-slide-id={END_SLIDE}>
                        <div className={styles.end}>
                            <FeedEnd feed={feed} />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function FeedEnd({ feed }: { feed: Feed }) {
    const { status, hasMore, includeSeen, pins, loadMore, restart } = feed;
    const empty = pins.length === 0;

    if (status === "locating") {
        return <p className={styles.message}>Finding your location…</p>;
    }

    if (status === "error") {
        return (
            <>
                <p className={styles.message}>Couldn&apos;t load pins.</p>
                <Button size="sm" variant="secondary" onClick={loadMore}>
                    try again
                </Button>
            </>
        );
    }

    if (status === "loading" || hasMore) {
        return <p className={styles.message}>Looking for pins nearby…</p>;
    }

    if (includeSeen) {
        return <p className={styles.message}>{empty ? "No pins around you yet." : "That's every pin around you."}</p>;
    }

    return (
        <>
            <p className={styles.message}>{empty ? "No new pins around you." : "You've seen everything nearby."}</p>
            <Button size="sm" variant="secondary" onClick={() => restart(true)}>
                show seen pins again
            </Button>
        </>
    );
}