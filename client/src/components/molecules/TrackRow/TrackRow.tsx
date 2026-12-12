import clsx from "clsx";
import type { TrackResult } from "@/src/api/music";
import { EighthNotes } from "@/src/components/atoms/Icon/icons";
import styles from "./trackRow.module.css";

type TrackRowProps = {
    track: Pick<TrackResult, "title" | "artist" | "coverSmall" | "coverMedium">;
    size?: "md" | "lg";
};

export function TrackRow({ track, size = "md" }: TrackRowProps) {
    const cover = size === "lg" ? track.coverMedium : track.coverSmall;
    const px = size === "lg" ? 64 : 40;

    return (
        <span className={clsx(styles.row, styles[size])}>
            {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt="" width={px} height={px} loading="lazy" className={styles.cover} />
            ) : (
                <span className={styles.cover}><EighthNotes size={px / 2} /></span>
            )}
            <span className={styles.text}>
                <span className={styles.title}>{track.title}</span>
                <span className={styles.artist}>{track.artist}</span>
            </span>
        </span>
    );
}