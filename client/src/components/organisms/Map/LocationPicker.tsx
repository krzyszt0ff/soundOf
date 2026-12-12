"use client";

import { MapContainer, useMap, useMapEvent } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import "leaflet/dist/leaflet.css";
import clsx from "clsx";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import { PIN_SIZE } from "@/src/config/map";
import { DarkTiles } from "./DarkTiles";
import styles from "./map.module.css";

type LocationPickerProps = {
    initialCenter: LatLngTuple;
    hue: number;
    onCenterChange: (center: LatLngTuple) => void;
};

export default function LocationPicker({ initialCenter, hue, onCenterChange }: LocationPickerProps) {
    return (
        <div className={styles.picker}>
            <MapContainer
                center={initialCenter}
                zoom={16}
                zoomControl={false}
                scrollWheelZoom="center"
                doubleClickZoom="center"
                touchZoom="center"
                className={styles.map}
            >
                <DarkTiles />
                <CenterTracker onCenterChange={onCenterChange} />
            </MapContainer>

            <div className={clsx(styles.pin, styles.centerPin)} aria-hidden="true">
                <span className="pin-tint" style={{ "--pin-hue": hue }}>
                    <MapPin size={PIN_SIZE} />
                </span>
            </div>
        </div>
    );
}

function CenterTracker({ onCenterChange }: Pick<LocationPickerProps, "onCenterChange">) {
    const map = useMap();
    
    useMapEvent("moveend", () => {
        const { lat, lng } = map.getCenter().wrap();
        onCenterChange([lat, lng]);
    });
    return null;
}