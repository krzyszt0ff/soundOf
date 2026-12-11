"use client";

import { Marker } from "react-leaflet";
import { divIcon, type DivIcon } from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import type { MapPinData } from "@/src/api/pins";
import { PinPopup } from "./PinPopup";
import styles from "./map.module.css";

const PIN_SIZE = 40;

const PIN_SVG = renderToStaticMarkup(<MapPin size={PIN_SIZE} />);

const iconCache = new Map<number, DivIcon>();

function getPinIcon(hue: number): DivIcon {
    let icon = iconCache.get(hue);
    if (!icon) {
        icon = divIcon({
            className: styles.pin,
            html: `<span class="pin-tint" style="--pin-hue: ${hue}">${PIN_SVG}</span>`,
            iconSize: [PIN_SIZE, PIN_SIZE],
            iconAnchor: [PIN_SIZE / 2, PIN_SIZE],
            popupAnchor: [0, -PIN_SIZE],
        });
        iconCache.set(hue, icon);
    }
    return icon;
}

export function PinMarker({ pin }: { pin: MapPinData }) {
    return (
        <Marker
            position={[pin.lat, pin.lon]}
            icon={getPinIcon(pin.hue)}
            title={`${pin.trackName} — ${pin.artists.join(", ")}`}
        >
            <PinPopup pin={pin} />
        </Marker>
    );
}