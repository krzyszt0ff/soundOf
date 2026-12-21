import { useState } from "react";
import Link from "next/link";
import type { FeedPin } from "@/src/api/feed";
import { ArrowLeft, EighthNotes, ExternalLink, Frown, MapPin, User } from "@/src/components/atoms/Icon/icons";
import { pinHref, profileHref } from "@/src/utils/routes";
import styles from "./feedOptions.module.css";

type FeedOptionsProps = {
    pin: FeedPin;
    onNotInterested: () => void;
};

type StreamingLink = { label: string; href: string };

function streamingLinks(pin: FeedPin): StreamingLink[] {
    const query = encodeURIComponent(`${pin.track.artists.join(" ")} ${pin.track.title}`);
    return [
        ...(pin.track.deezerId !== null
            ? [{ label: "Deezer", href: `https://www.deezer.com/track/${pin.track.deezerId}` }]
            : []),
        /* LINKING TO OTHER STREAMING SERVICES DONE THIS WAY TEMPORARILY (?) 
        MIGHT SYNC DATA WITH OTHER STREAMING SERVICES IN A MORE ROBUST WAY IN THE FUTURE*/
        { label: "Spotify", href: `https://open.spotify.com/search/${query}` },
        { label: "YouTube Music", href: `https://music.youtube.com/search?q=${query}` },
    ];
}

export function FeedOptions({ pin, onNotInterested }: FeedOptionsProps) {
    const [view, setView] = useState<"main" | "streaming">("main");

    if (view === "streaming") {
        return (
            <ul className={styles.list}>
                <li>
                    <button type="button" className={styles.item} onClick={() => setView("main")}>
                        <ArrowLeft size={20} /> back
                    </button>
                </li>
                {streamingLinks(pin).map((link) => (
                    <li key={link.label}>
                        <a className={styles.item} href={link.href} target="_blank" rel="noopener noreferrer">
                            <ExternalLink size={20} /> {link.label}
                            <span className="sr-only"> (opens in a new tab)</span>
                        </a>
                    </li>
                ))}
            </ul>
        );
    }

    return (
        <ul className={styles.list}>
            <li>
                <Link className={styles.item} href={pinHref(pin)}>
                    <MapPin size={20} /> View pin
                </Link>
            </li>
            <li>
                <button type="button" className={styles.item} onClick={() => setView("streaming")}>
                    <EighthNotes size={20} /> Find on streaming
                </button>
            </li>
            <li>
                <Link className={styles.item} href={profileHref(pin.author.username)}>
                    <User size={20} /> View profile
                </Link>
            </li>
            <li>
                <button type="button" className={styles.item} onClick={onNotInterested}>
                    <Frown size={20} /> Not interested
                </button>
            </li>
        </ul>
    );
}