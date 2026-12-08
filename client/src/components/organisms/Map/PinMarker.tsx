"use client";

import { Marker } from "react-leaflet";
import { divIcon, type DivIcon } from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import type { MapPinData } from "@/src/api/pins";
import { PinPopup } from "./PinPopup";
import { colorForId, type PinColor } from "./pinColors";
import styles from "./map.module.css";

const PIN_SIZE = 32;

const PIN_SVG = renderToStaticMarkup(<MapPin size={PIN_SIZE} />);

const iconCache = new Map<string, DivIcon>();

function getPinIcon(color: PinColor): DivIcon {
    let icon = iconCache.get(color);
    if (!icon) {
        icon = divIcon({
            className: `${styles.pin} ${styles[color]}`,
            html: PIN_SVG,
            iconSize: [PIN_SIZE, PIN_SIZE],
            iconAnchor: [PIN_SIZE / 2, PIN_SIZE],
            popupAnchor: [0, -PIN_SIZE],
        });
        iconCache.set(color, icon);
    }
    return icon;
}

export function PinMarker({ pin }: { pin: MapPinData }) {
    const color = colorForId(pin.id);

    return (
        <Marker
            position={[pin.lat, pin.lon]}
            icon={getPinIcon(color)}
            title={`${pin.trackName} — ${pin.artists.join(", ")}`}
        >
            <PinPopup pin={pin} color={color} />
        </Marker>
    );
}