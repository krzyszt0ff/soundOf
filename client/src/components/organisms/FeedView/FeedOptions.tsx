import { useState } from "react";
import Link from "next/link";
import type { FeedPin } from "@/src/api/feed";
import { Button } from "@/src/components/atoms/Button/Button";
import { ArrowLeft, EighthNotes, ExternalLink, Flag, Frown, MapPin, User } from "@/src/components/atoms/Icon/icons";
import { ReportForm } from "@/src/components/molecules/ReportForm/ReportForm";
import { pinHref, profileHref } from "@/src/utils/routes";
import styles from "./feedOptions.module.css";

type FeedOptionsProps = {
    pin: FeedPin;
    onNotInterested: () => void;
    onReported: () => void;
    onDone: () => void;
};

type OptionsView = "main" | "streaming" | "report" | "reported";

type StreamingLink = { label: string; href: string };

function streamingLinks(pin: FeedPin): StreamingLink[] {
    const query = encodeURIComponent(`${pin.track.artists.join(" ")} ${pin.track.title}`);
    return [
        ...(pin.track.deezerId !== null
            ? [{ label: "Deezer", href: `https://www.deezer.com/track/${pin.track.deezerId}` }]
            : []),
        { label: "Spotify", href: `https://open.spotify.com/search/${query}` },
        { label: "YouTube Music", href: `https://music.youtube.com/search?q=${query}` },
    ];
}

export function FeedOptions({ pin, onNotInterested, onReported, onDone }: FeedOptionsProps) {
    const [view, setView] = useState<OptionsView>("main");

    if (view === "report") {
        return (
            <ReportForm
                pinId={pin.id}
                onCancel={() => setView("main")}
                onReported={() => {
                    setView("reported");
                    onReported();
                }}
            />
        );
    }

    if (view === "reported") {
        return (
            <div className={styles.done}>
                <p>Thanks for letting us know. This pin won&apos;t show up in your feed anymore.</p>
                <Button size="sm" variant="secondary" onClick={onDone}>
                    done
                </Button>
            </div>
        );
    }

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
            <li>
                <button type="button" className={styles.item} onClick={() => setView("report")}>
                    <Flag size={20} /> Report
                </button>
            </li>
        </ul>
    );
}