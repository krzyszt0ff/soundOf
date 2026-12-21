import type { ReactNode } from "react";
import clsx from "clsx";
import { CircleAlert, EighthNotes, LoaderCircle, Pause, Play } from "@/src/components/atoms/Icon/icons";
import type { PreviewStatus } from "@/src/hooks/useAudioPreview";
import { resizeCover } from "@/src/utils/cover";
import styles from "./playableCover.module.css";

export type CoverPlayback = PreviewStatus | "locked";

type PlayableCoverProps = {
    coverUrl: string | null;
    playback: CoverPlayback;
    onToggle?: () => void;
    sizes?: string;
    eager?: boolean;
    className?: string;
    children?: ReactNode; // overlays drawn on top, e.g. a badge
};

function toggleLabel(playback: CoverPlayback): string {
    switch (playback) {
        case "locked":  return "Play preview and start autoplay";
        case "loading": return "Loading preview…";
        case "playing": return "Pause preview";
        case "error":   return "Preview unavailable, tap to retry";
        case "idle":
        case "paused":  return "Play preview";
    }
}

function PlaybackIcon({ playback }: { playback: CoverPlayback }) {
    switch (playback) {
        case "loading": return <LoaderCircle size={56} className={styles.spin} />;
        case "playing": return <Pause size={56} fill="currentColor" />;
        case "error":   return <CircleAlert size={56} />;
        default:        return <Play size={56} fill="currentColor" />;
    }
}

export function PlayableCover({
    coverUrl,
    playback,
    onToggle,
    sizes = "100vw",
    eager = false,
    className,
    children,
}: PlayableCoverProps) {
    const small = resizeCover(coverUrl, 500);
    const loading = eager ? "eager" : "lazy";

    const image =
        coverUrl && small ? (
            // eslint-disable-next-line @next/next/no-img-element -- Deezer covers, sized with srcSet
            <img
                src={small}
                srcSet={`${small} 500w, ${coverUrl} 1000w`}
                sizes={sizes}
                alt=""
                loading={loading}
                className={styles.cover}
            />
        ) : (
            <span className={styles.placeholder}>
                <EighthNotes size={48} />
            </span>
        );

    return (
        <div className={clsx(styles.root, playback === "playing" && styles.playing, className)}>
            {small && (
                // eslint-disable-next-line @next/next/no-img-element -- blurred glow, same file as the cover
                <img src={small} alt="" aria-hidden="true" loading={loading} className={styles.glow} />
            )}

            {onToggle ? (
                <button type="button" className={styles.button} onClick={onToggle} aria-label={toggleLabel(playback)}>
                    {image}
                    <span className={styles.icon} data-playback={playback} aria-hidden="true">
                        <PlaybackIcon playback={playback} />
                        {playback === "locked" && <span className={styles.hint}>tap to listen</span>}
                    </span>
                </button>
            ) : (
                image
            )}

            {children && <div className={styles.overlay}>{children}</div>}
        </div>
    );
}