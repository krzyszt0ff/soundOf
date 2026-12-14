"use client";

import { useEffect, useRef } from "react";
import { Marker } from "react-leaflet";
import { divIcon, type DivIcon, type Marker as LeafletMarker } from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import type { MapPinData } from "@/src/api/pins";
import { PinPopup } from "./PinPopup";
import { PIN_SIZE } from "@/src/config/map";
import styles from "./map.module.css";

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

type PinMarkerProps = {
    pin: MapPinData;
    autoOpen?: boolean;
    onExpand: () => void;
};

export function PinMarker({ pin, autoOpen = false, onExpand }: PinMarkerProps) {
    const markerRef = useRef<LeafletMarker>(null);

    useEffect(() => {
        if (autoOpen) markerRef.current?.openPopup();
    }, [autoOpen]);

    return (
        <Marker
            ref={markerRef}
            position={[pin.lat, pin.lon]}
            icon={getPinIcon(pin.hue)}
            title={`${pin.trackName} — ${pin.artists.join(", ")}`}
        >
            <PinPopup pin={pin} onExpand={onExpand} />
        </Marker>
    );
}