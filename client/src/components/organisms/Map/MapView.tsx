"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams, type ReadonlyURLSearchParams } from "next/navigation";
import { MapContainer } from "react-leaflet";
import type { LatLngTuple, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Button } from "@/src/components/atoms/Button/Button";
import { Globe, User, Users } from "@/src/components/atoms/Icon/icons";
import { SegmentedControl, type SegmentOption } from "@/src/components/molecules/SegmentedControl/SegmentedControl";
import { PinSheet } from "@/src/components/organisms/PinSheet/PinSheet";
import { DEFAULT_CENTER, USER_ZOOM } from "@/src/config/map";
import { useGeolocation, type GeoState } from "@/src/hooks/useGeolocation";
import { parseCoord } from "@/src/utils/coords";
import { pinQuery } from "@/src/utils/routes";
import type { MapPinData, PinScope } from "@/src/api/pins";
import { DarkTiles } from "./DarkTiles";
import { LocateButton } from "./LocateButton";
import { PinsLayer } from "./PinsLayer";
import { SheetFocus } from "./SheetFocus";
import { UserLocationLayer } from "./UserLocationLayer";
import styles from "./map.module.css";

type MapFocus = {
    pinId: string;
    center: LatLngTuple;
};

type Viewport = {
    center: LatLngTuple;
    zoom: number;
    follow: boolean;
};

const SCOPE_OPTIONS: SegmentOption<PinScope>[] = [
    { value: "all", label: "All pins", icon: <Globe size={20} /> },
    { value: "friends", label: "Friends' pins", icon: <Users size={20} /> },
    { value: "mine", label: "My pins", icon: <User size={20} /> },
];

let rememberedScope: PinScope = "all";

function readCenter(params: ReadonlyURLSearchParams): LatLngTuple | null {
    const lat = parseCoord(params.get("lat"), 90);
    const lng = parseCoord(params.get("lng"), 180);
    return lat !== null && lng !== null ? [lat, lng] : null;
}

function readFocus(params: ReadonlyURLSearchParams): MapFocus | null {
    const pinId = params.get("focus");
    const center = readCenter(params);
    if (!pinId || !center) return null;
    return { pinId, center };
}

function initialViewport(params: ReadonlyURLSearchParams, focus: MapFocus | null, geo: GeoState): Viewport {
    if (focus) return { center: focus.center, zoom: 16, follow: false };

    const linkedCenter = params.get("pin") ? readCenter(params) : null;
    if (linkedCenter) return { center: linkedCenter, zoom: 16, follow: false };

    if (geo.status === "ready") {
        return { center: [geo.position.lat, geo.position.lng], zoom: USER_ZOOM, follow: true };
    }

    if (geo.status === "locating" && geo.lastKnown) {
        return { center: [geo.lastKnown.lat, geo.lastKnown.lng], zoom: USER_ZOOM, follow: true };
    }

    return { center: DEFAULT_CENTER, zoom: 13, follow: true };
}

export default function MapView() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const geo = useGeolocation();

    const [focus] = useState(() => readFocus(searchParams));
    const [viewport] = useState(() => initialViewport(searchParams, focus, geo));
    const [following, setFollowing] = useState(viewport.follow);
    const [scope, setScope] = useState<PinScope>(() => rememberedScope);
    const mapRef = useRef<LeafletMap | null>(null);
    const sheetPushedRef = useRef(false);

    const sheetPinId = searchParams.get("pin");
    const [shownPinId, setShownPinId] = useState(sheetPinId);

    const [sheetHeight, setSheetHeight] = useState(0);
    const sheetCenter = sheetPinId ? readCenter(searchParams) : null;

    if (sheetPinId !== null && sheetPinId !== shownPinId) {
        setShownPinId(sheetPinId);
    }

    const sheetClosing = shownPinId !== null && sheetPinId === null;

    useEffect(() => {
        if (focus) window.history.replaceState(null, "", window.location.pathname);
    }, [focus]);

    function changeScope(next: PinScope) {
        rememberedScope = next;
        setScope(next);
    }

    function openPinSheet(pin: MapPinData) {
        const url = `?${pinQuery(pin)}`;
        if (sheetPinId) {
            // hopping between pins swaps the current history entry, so one Back (or close) ends the whole sheet
            window.history.replaceState(null, "", url);
        } else {
            sheetPushedRef.current = true;
            window.history.pushState(null, "", url);
        }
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

    const [deletedPinIds, setDeletedPinIds] = useState<ReadonlySet<string>>(() => new Set());

    function handlePinDeleted(pinId: string) {
        setDeletedPinIds((prev) => new Set(prev).add(pinId));
        closePinSheet();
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
                {sheetPinId && sheetCenter && sheetHeight > 0 && (
                    <SheetFocus
                        key={sheetPinId}
                        lat={sheetCenter[0]}
                        lng={sheetCenter[1]}
                        sheetHeight={sheetHeight}
                    />
                )}
                <DarkTiles />
                <PinsLayer
                    focusPinId={focus?.pinId ?? null}
                    selectedPinId={sheetPinId}
                    hiddenPinIds={deletedPinIds}
                    scope={scope}
                    onExpandPin={openPinSheet}
                />
                <UserLocationLayer geo={geo} follow={following} onDetach={() => setFollowing(false)} />
            </MapContainer>

            <SegmentedControl
                legend="Show pins"
                options={SCOPE_OPTIONS}
                value={scope}
                onChange={changeScope}
                variant="icons"
                className={styles.mapFilter}
            />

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
                    onDeleted={handlePinDeleted}
                    onExited={() => {
                        setShownPinId(null);
                        setSheetHeight(0);
                    }}
                    onHeightChange={setSheetHeight}
                />
            )}
        </div>
    );
}