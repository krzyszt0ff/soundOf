"use client";

import { Marker } from "react-leaflet";
import { divIcon, type DivIcon } from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import type { MapPinData } from "@/src/api/pins";
import styles from "./map.module.css";

const PIN_SIZE = 32;
const PIN_COLORS = ["--accent-cyan", "--accent-magenta", "--accent-yellow", "--accent-green-glow"];

const PIN_SVG = renderToStaticMarkup(<MapPin size={PIN_SIZE} />);

const iconCache = new Map<string, DivIcon>();

function getPinIcon(colorVar: string): DivIcon {
    let icon = iconCache.get(colorVar);
    if (!icon) {
        icon = divIcon({
            className: styles.pin,
            html: `<span style="color: var(${colorVar})">${PIN_SVG}</span>`,
            iconSize: [PIN_SIZE, PIN_SIZE],
            iconAnchor: [PIN_SIZE / 2, PIN_SIZE],
        });
        iconCache.set(colorVar, icon);
    }
    return icon;
}

/* Pin color currently randomised, in future users will be able to select it (probablyy) */
function colorForId(id: string): string {
    let hash = 0;
    for (const char of id) {
        hash = (hash * 31 + char.charCodeAt(0)) | 0;
    }
    return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}

export function PinMarker({ pin }: { pin: MapPinData }) {
    return (
        <Marker
            position={[pin.lat, pin.lon]}
            icon={getPinIcon(colorForId(pin.id))}
            title={`${pin.trackName} — ${pin.artists.join(", ")}`}
        />
    );
}