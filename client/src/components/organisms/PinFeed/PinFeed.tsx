"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { PinSummary } from "@/src/api/pins";
import { fetchProfilePins, type PinPage, type PinSort } from "@/src/api/profile";
import { Button } from "@/src/components/atoms/Button/Button";
import { PinCard } from "@/src/components/molecules/PinCard/PinCard";
import styles from "./pinFeed.module.css";

type FeedStatus = "idle" | "loading" | "error";

type PinFeedProps = {
    profileId: string;
    sort: PinSort;
    pageSize: number;
    initialPage: PinPage | null;
    emptyText: string;
};

export function PinFeed({ profileId, sort, pageSize, initialPage, emptyText }: PinFeedProps) {
    const [pins, setPins] = useState<PinSummary[]>(initialPage?.pins ?? []);
    const [hasMore, setHasMore] = useState(initialPage?.hasMore ?? false);
    const [status, setStatus] = useState<FeedStatus>(initialPage ? "idle" : "error");

    const sentinelRef = useRef<HTMLDivElement>(null);
    const loadingRef = useRef(false);

    async function loadMore() {
        if (loadingRef.current) return;
        loadingRef.current = true;
        setStatus("loading");

        try {
            const page = await fetchProfilePins(profileId, { sort, offset: pins.length, limit: pageSize });
            setPins((prev) => {
                const seen = new Set(prev.map((p) => p.id));
                return [...prev, ...page.pins.filter((p) => !seen.has(p.id))];
            });
            setHasMore(page.hasMore);
            setStatus("idle");
        } catch {
            setStatus("error");
        } finally {
            loadingRef.current = false;
        }
    }

    const onSentinelVisible = useEffectEvent(() => {
        void loadMore();
    });

    useEffect(() => {
        if (!hasMore || status !== "idle") return;
        const sentinel = sentinelRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) onSentinelVisible();
            },
            { rootMargin: "600px 0px" },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [hasMore, status]);

    if (pins.length === 0 && status !== "error") {
        return <p className={styles.message}>{emptyText}</p>;
    }

    return (
        <div className={styles.feed}>
            <ul className={styles.list}>
                {pins.map((pin) => (
                    <li key={pin.id}>
                        <PinCard pin={pin} />
                    </li>
                ))}
            </ul>

            <div ref={sentinelRef} aria-hidden="true" />

            <div className={styles.footer} aria-live="polite">
                {status === "loading" && <p className={styles.message}>Loading more pins…</p>}
                {status === "error" && (
                    <>
                        <p className={styles.message}>Couldn&apos;t load pins.</p>
                        <Button size="sm" variant="secondary" onClick={() => void loadMore()}>
                            try again
                        </Button>
                    </>
                )}
                {!hasMore && status === "idle" && pins.length > 0 && (
                    <p className={styles.message}>That&apos;s all of them.</p>
                )}
            </div>
        </div>
    );
}