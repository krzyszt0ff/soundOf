import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { TrackResult } from "@/src/api/music";
import { Field } from "@/src/components/molecules/Field/Field";
import { TrackRow } from "@/src/components/molecules/TrackRow/TrackRow";
import { useRecentTracks } from "@/src/hooks/useRecentTracks";
import { useTrackSearch, type SearchStatus } from "@/src/hooks/useTrackSearch";
import styles from "./trackSearch.module.css";

type TrackSearchProps = {
    onSelect: (track: TrackResult) => void;
};

function statusText(status: SearchStatus, count: number): string {
    switch (status) {
        case "idle":    return "";
        case "loading": return "Searching…";
        case "error":   return "Couldn't reach the music provider";
        case "done":    return count === 0 ? "No songs found" : "";
    }
}

export function TrackSearch({ onSelect }: TrackSearchProps) {
    const [input, setInput] = useState("");
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);

    const { status, tracks, searchNow } = useTrackSearch(input);
    const recent = useRecentTracks();

    const listboxId = useId();
    const optionId = (index: number) => `${listboxId}-option-${index}`;
    const listRef = useRef<HTMLUListElement>(null);

    const showingRecent = status === "idle";
    const options = showingRecent ? recent : tracks;
    const message = statusText(status, tracks.length);
    const expanded = open && options.length > 0;
    const showPanel = open && (expanded || message !== "");
    const active = expanded && activeIndex < options.length ? activeIndex : -1;

    useEffect(() => {
        if (active < 0) return;
        listRef.current?.children[active]?.scrollIntoView({ block: "nearest" });
    }, [active]);

    function close() {
        setOpen(false);
        setActiveIndex(-1);
    }

    function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
        if (e.nativeEvent.isComposing) return;

        switch (e.key) {
            case "ArrowDown":
                e.preventDefault();
                if (!open) {
                    setOpen(true);
                } else if (options.length > 0) {
                    setActiveIndex(active + 1 >= options.length ? 0 : active + 1);
                }
                break;

            case "ArrowUp":
                e.preventDefault();
                if (expanded) {
                    setActiveIndex(active <= 0 ? options.length - 1 : active - 1);
                }
                break;

            case "Enter":
                e.preventDefault();
                if (active >= 0) {
                    onSelect(options[active]);
                } else {
                    searchNow();
                    setOpen(true);
                }
                break;

            case "Escape":
                if (open) {
                    e.preventDefault();
                    close();
                }
                break;
        }
    }

    return (
        <div className={styles.search}>
            <Field
                className={styles.input}
                label="song"
                type="search"
                role="combobox"
                aria-expanded={expanded}
                aria-controls={expanded ? listboxId : undefined}
                aria-autocomplete="list"
                aria-activedescendant={active >= 0 ? optionId(active) : undefined}
                value={input}
                onChange={(e) => {
                    setInput(e.target.value);
                    setOpen(true);
                    setActiveIndex(-1);
                }}
                onFocus={() => setOpen(true)}
                onBlur={close}
                onKeyDown={handleKeyDown}
                placeholder="Search for a song or artist"
                autoComplete="off"
                enterKeyHint="search"
            />

            <p className="sr-only" aria-live="polite">{message}</p>

            {showPanel && (
                <div className={styles.panel} onMouseDown={(e) => e.preventDefault()}>
                    {message && <p className={styles.message}>{message}</p>}
                    {showingRecent && expanded && <p className={styles.heading}>your recent songs</p>}

                    {expanded && (
                        <ul
                            ref={listRef}
                            id={listboxId}
                            role="listbox"
                            aria-label={showingRecent ? "Your recent songs" : "Search results"}
                            className={styles.results}
                        >
                            {options.map((track, index) => (
                                <li
                                    key={track.deezerId}
                                    id={optionId(index)}
                                    role="option"
                                    aria-selected={index === active}
                                    className={styles.result}
                                    onMouseMove={() => {
                                        if (index !== active) setActiveIndex(index);
                                    }}
                                    onClick={() => onSelect(track)}
                                >
                                    <TrackRow track={track} />
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
}