"use client";

import { useEffect, useRef } from "react";
import { Marker } from "react-leaflet";
import { divIcon, type DivIcon, type Marker as LeafletMarker } from "leaflet";
import { renderToStaticMarkup } from "react-dom/server";
import clsx from "clsx";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import type { MapPinData } from "@/src/api/pins";
import { PIN_SIZE } from "@/src/config/map";
import { PinPopup } from "./PinPopup";
import styles from "./map.module.css";

const PIN_SVG = renderToStaticMarkup(<MapPin size={PIN_SIZE} />);

const iconCache = new Map<string, DivIcon>();

function getPinIcon(hue: number, selected: boolean): DivIcon {
    const key = `${hue}:${selected}`;
    let icon = iconCache.get(key);
    if (!icon) {
        icon = divIcon({
            className: clsx(styles.pin, selected && styles.pinSelected),
            html: `<span class="pin-tint" style="--pin-hue: ${hue}">${PIN_SVG}</span>`,
            iconSize: [PIN_SIZE, PIN_SIZE],
            iconAnchor: [PIN_SIZE / 2, PIN_SIZE],
            popupAnchor: [0, -PIN_SIZE],
        });
        iconCache.set(key, icon);
    }
    return icon;
}

type PinMarkerProps = {
    pin: MapPinData;
    autoOpen?: boolean;
    selected?: boolean;
    onExpand: () => void;
    onPopupOpen?: () => void;
};

export function PinMarker({ pin, autoOpen = false, selected = false, onExpand, onPopupOpen }: PinMarkerProps) {
    const markerRef = useRef<LeafletMarker>(null);

    useEffect(() => {
        if (autoOpen) markerRef.current?.openPopup();
    }, [autoOpen]);

    return (
        <Marker
            ref={markerRef}
            position={[pin.lat, pin.lon]}
            icon={getPinIcon(pin.hue, selected)}
            zIndexOffset={selected ? 1000 : 0}
            eventHandlers={{ popupopen: () => onPopupOpen?.() }}
            title={`${pin.trackName} — ${pin.artists.join(", ")}`}
        >
            <PinPopup pin={pin} onExpand={onExpand} />
        </Marker>
    );
}