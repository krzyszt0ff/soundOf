"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import styles from "./swipeTabs.module.css";

export type SwipeTab = {
    id: string;
    label: string;
    href: string;
    content: ReactNode;
};

type SwipeTabsProps = {
    label: string;
    tabs: SwipeTab[];
    initialIndex?: number;
};

export function SwipeTabs({ label, tabs, initialIndex = 0 }: SwipeTabsProps) {
    const [active, setActive] = useState(initialIndex);
    const baseId = useId();
    const trackRef = useRef<HTMLDivElement>(null);
    const tablistRef = useRef<HTMLDivElement>(null);

    const tabId = (i: number) => `${baseId}-tab-${i}`;
    const panelId = (i: number) => `${baseId}-panel-${i}`;

    useLayoutEffect(() => {
        const track = trackRef.current;
        if (!track) return;
        track.scrollTo({ left: initialIndex * track.clientWidth, behavior: "instant" });
        tablistRef.current?.style.setProperty("--progress", String(initialIndex));
    }, [initialIndex]);

    function handleScroll() {
        const track = trackRef.current;
        if (!track) return;

        const progress = track.scrollLeft / track.clientWidth;
        tablistRef.current?.style.setProperty("--progress", String(progress));

        const index = Math.min(tabs.length - 1, Math.max(0, Math.round(progress)));
        if (index !== active) {
            setActive(index);
            window.history.replaceState(null, "", tabs[index].href);
        }
    }

    function goTo(index: number) {
        const track = trackRef.current;
        track?.scrollTo({ left: index * track.clientWidth });
    }

    function handleKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
        let next: number | null = null;
        if (e.key === "ArrowRight") next = (index + 1) % tabs.length;
        if (e.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") next = 0;
        if (e.key === "End") next = tabs.length - 1;
        if (next === null) return;

        e.preventDefault();
        goTo(next);
        document.getElementById(tabId(next))?.focus();
    }

    return (
        <div className={styles.root} style={{ "--tab-count": tabs.length }}>
            <div ref={tablistRef} role="tablist" aria-label={label} className={styles.tablist}>
                {tabs.map((tab, i) => (
                    <button
                        key={tab.id}
                        id={tabId(i)}
                        type="button"
                        role="tab"
                        aria-selected={i === active}
                        aria-controls={panelId(i)}
                        tabIndex={i === active ? 0 : -1}
                        className={styles.tab}
                        onClick={() => goTo(i)}
                        onKeyDown={(e) => handleKeyDown(e, i)}
                    >
                        {tab.label}
                    </button>
                ))}
                <span className={styles.indicator} aria-hidden="true" />
            </div>

            <div ref={trackRef} className={styles.track} onScroll={handleScroll}>
                {tabs.map((tab, i) => (
                    <section
                        key={tab.id}
                        id={panelId(i)}
                        role="tabpanel"
                        aria-labelledby={tabId(i)}
                        inert={i !== active}
                        className={styles.panel}
                    >
                        {tab.content}
                    </section>
                ))}
            </div>
        </div>
    );
}