"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { MapContainer } from "react-leaflet";
import type { LatLngTuple, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/src/components/atoms/Button/Button";
import { PinSheet } from "@/src/components/organisms/PinSheet/PinSheet";
import { DEFAULT_CENTER, USER_ZOOM } from "@/src/config/map";
import { useGeolocation, type GeoState } from "@/src/hooks/useGeolocation";
import { parseCoord } from "@/src/utils/coords";
import { DarkTiles } from "./DarkTiles";
import { LocateButton } from "./LocateButton";
import { PinsLayer } from "./PinsLayer";
import { UserLocationLayer } from "./UserLocationLayer";
import styles from "./map.module.css";

type MapFocus = {
    pinId: string;
    center: LatLngTuple;
};

type Viewport = {
    center: LatLngTuple;
    zoom: number;
};

function readFocus(params: ReadonlyURLSearchParams): MapFocus | null {
    const pinId = params.get("focus");
    const lat = parseCoord(params.get("lat"), 90);
    const lng = parseCoord(params.get("lng"), 180);
    if (!pinId || lat === null || lng === null) return null;
    return { pinId, center: [lat, lng] };
}

function initialViewport(focus: MapFocus | null, geo: GeoState): Viewport {
    if (focus) return { center: focus.center, zoom: 16 };
    if (geo.status === "ready") return { center: [geo.position.lat, geo.position.lng], zoom: USER_ZOOM };
    return { center: DEFAULT_CENTER, zoom: 13 };
}

export default function MapView() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const geo = useGeolocation();

    const [focus] = useState(() => readFocus(searchParams));
    const [viewport] = useState(() => initialViewport(focus, geo));
    const [following, setFollowing] = useState(!focus);
    const mapRef = useRef<LeafletMap | null>(null);
    const sheetPushedRef = useRef(false);

    const sheetPinId = searchParams.get("pin");
    const [shownPinId, setShownPinId] = useState(sheetPinId);

    if (sheetPinId !== null && sheetPinId !== shownPinId) {
        setShownPinId(sheetPinId);
    }

    const sheetClosing = shownPinId !== null && sheetPinId === null;

    useEffect(() => {
        if (focus) window.history.replaceState(null, "", window.location.pathname);
    }, [focus]);

    function openPinSheet(pinId: string) {
        sheetPushedRef.current = true;
        window.history.pushState(null, "", `?pin=${encodeURIComponent(pinId)}`);
    }

    function closePinSheet() {
        if (sheetPushedRef.current) {
            sheetPushedRef.current = false;
            window.history.back();
        } else {
            window.history.replaceState(null, "", window.location.pathname);
        }
    }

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
                center={viewport.center}
                zoom={viewport.zoom}
                zoomControl={false}
                className={styles.map}
            >
                <DarkTiles />
                <PinsLayer focusPinId={focus?.pinId ?? null} onExpandPin={openPinSheet} />
                <UserLocationLayer geo={geo} follow={following} onDetach={() => setFollowing(false)} />
            </MapContainer>

            <LocateButton geo={geo} following={following} onFollow={() => setFollowing(true)} />

            <div className={styles.mapActions}>
                <Button size="lg" onClick={handleDropPin}>drop a pin</Button>
            </div>

            {shownPinId && (
                <PinSheet
                    key={shownPinId}
                    pinId={shownPinId}
                    closing={sheetClosing}
                    onClose={closePinSheet}
                    onExited={() => setShownPinId(null)}
                />
            )}
        </div>
    );
}