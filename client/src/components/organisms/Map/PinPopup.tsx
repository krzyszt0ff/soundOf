"use client";

import { Popup } from "react-leaflet";
import type { MapPinData } from "@/src/api/pins";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Maximize2 } from "@/src/components/atoms/Icon/icons";
import { formatDate } from "@/src/utils/format";
import styles from "./map.module.css";

type PinPopupProps = {
    pin: MapPinData;
    onExpand: () => void;
};

export function PinPopup({ pin, onExpand }: PinPopupProps) {
    return (
        <Popup
            className={styles.pinPopup}
            closeButton={false}
            minWidth={160}
            maxWidth={240}
        >
            <div className={styles.popupContent}>
                <IconButton
                    label="Show details"
                    icon={<Maximize2 size={16} />}
                    onClick={onExpand}
                    className={styles.popupExpand}
                />
                {pin.coverUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={pin.coverUrl} alt="" width={64} height={64} className={styles.popupCover} />
                )}
                <p className={styles.popupTitle}>{pin.trackName}</p>
                <p className={`${styles.popupMeta} ${styles.popupAuthor}`}>@{pin.author.username}</p>
                <time dateTime={pin.publishedAt} className={styles.popupMeta}>
                    {formatDate(pin.publishedAt)}
                </time>
            </div>
        </Popup>
    );
}