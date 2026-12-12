"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { MapContainer } from "react-leaflet";
import type { LatLngTuple, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/src/components/atoms/Button/Button";
import { DEFAULT_CENTER } from "@/src/config/map";
import { parseCoord } from "@/src/utils/coords";
import { DarkTiles } from "./DarkTiles";
import { PinsLayer } from "./PinsLayer";
import styles from "./map.module.css";

type MapFocus = {
    pinId: string;
    center: LatLngTuple;
};

function readFocus(params: ReadonlyURLSearchParams): MapFocus | null {
    const pinId = params.get("pin");
    const lat = parseCoord(params.get("lat"), 90);
    const lng = parseCoord(params.get("lng"), 180);
    if (!pinId || lat === null || lng === null) return null;
    return { pinId, center: [lat, lng] };
}

export default function MapView() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [focus] = useState(() => readFocus(searchParams));
    const mapRef = useRef<LeafletMap | null>(null);

    useEffect(() => {
        if (focus) window.history.replaceState(null, "", window.location.pathname);
    }, [focus]);

    function handleDropPin() {
        const center = mapRef.current?.getCenter().wrap();
        const query = center
            ? `?lat=${center.lat.toFixed(5)}&lng=${center.lng.toFixed(5)}`
            : "";
        router.push(`/drop${query}`);
    }

    return (
        <div className={styles.mapShell}>
            <MapContainer
                ref={mapRef}
                center={focus?.center ?? DEFAULT_CENTER}
                zoom={focus ? 16 : 13}
                zoomControl={false}
                className={styles.map}
            >
                <DarkTiles />
                <PinsLayer focusPinId={focus?.pinId ?? null} />
            </MapContainer>

            <div className={styles.mapActions}>
                <Button size="lg" onClick={handleDropPin}>drop a pin</Button>
            </div>
        </div>
    );
}