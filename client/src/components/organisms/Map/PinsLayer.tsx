"use client";

import { useEffect, useState } from "react";
import { useMap, useMapEvent } from "react-leaflet";
import type { LatLngBounds, Map as LeafletMap } from "leaflet";
import { fetchPinsInBounds, type Bounds, type MapPinData, type PinScope } from "@/src/api/pins";
import { PinMarker } from "./PinMarker";

const MIN_ZOOM_FOR_PINS = 10;

type PinsLayerProps = {
    focusPinId: string | null;
    selectedPinId: string | null;
    scope: PinScope;
    onExpandPin: (pin: MapPinData) => void;
    hiddenPinIds: ReadonlySet<string>;
};

function toBounds(b: LatLngBounds): Bounds {
    return {
        minLat: Math.max(b.getSouth(), -90),
        maxLat: Math.min(b.getNorth(), 90),
        minLon: Math.max(b.getWest(), -180),
        maxLon: Math.min(b.getEast(), 180),
    };
}

function paddedViewIfZoomedIn(map: LeafletMap): LatLngBounds | null {
    return map.getZoom() >= MIN_ZOOM_FOR_PINS ? map.getBounds().pad(0.5) : null;
}

export function PinsLayer({ focusPinId, selectedPinId, scope, onExpandPin, hiddenPinIds }: PinsLayerProps) {
    const map = useMap();
    const [query, setQuery] = useState<LatLngBounds | null>(() => paddedViewIfZoomedIn(map));
    const [pins, setPins] = useState<MapPinData[]>([]);
    const [openPinId, setOpenPinId] = useState(focusPinId);

    useMapEvent("moveend", () => {
        if (map.getZoom() < MIN_ZOOM_FOR_PINS) return;
        if (query?.contains(map.getBounds())) return;
        setQuery(map.getBounds().pad(0.5));
    });

    useMapEvent("popupclose", () => setOpenPinId(null));

    useEffect(() => {
        if (!query) return;

        const controller = new AbortController();

        fetchPinsInBounds(toBounds(query), scope, controller.signal)
            .then(setPins)
            .catch((err) => {
                if (err instanceof DOMException && err.name === "AbortError") return;
                console.error("Loading pins failed:", err);
            });

        return () => controller.abort();
    }, [query, scope]);

    return pins
        .filter((pin) => !hiddenPinIds.has(pin.id))
        .map((pin) => (
            <PinMarker
                key={pin.id}
                pin={pin}
                autoOpen={pin.id === openPinId}
                selected={pin.id === selectedPinId || pin.id === openPinId}
                onPopupOpen={() => setOpenPinId(pin.id)}
                onExpand={() => onExpandPin(pin)}
            />
        ));
}