"use client";

import { Popup } from "react-leaflet";
import type { MapPinData } from "@/src/api/pins";
import styles from "./map.module.css";
import type { PinColor } from "./pinColors";

type PinPopupProps = {
    pin: MapPinData;
    color: PinColor;
};

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

export function PinPopup({ pin, color }: PinPopupProps) {
    return (
        <Popup className={`${styles.pinPopup} ${styles[color]}`} closeButton={false} minWidth={160}>
            <div className={styles.popupContent}>
                {pin.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pin.coverUrl} alt="" width={64} height={64} className={styles.popupCover} />
                )}
                <p className={styles.popupTitle}>{pin.trackName}</p>
                <p className={`${styles.popupMeta} ${styles.popupAuthor}`}>@{pin.author.username}</p>
                <time dateTime={pin.publishedAt} className={styles.popupMeta}>
                    {dateFormatter.format(new Date(pin.publishedAt))}
                </time>
            </div>
        </Popup>
    );
}