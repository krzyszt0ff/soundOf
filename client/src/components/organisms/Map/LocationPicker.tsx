"use client";

import { useEffect, useState } from "react";
import { MapContainer, useMap } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import "leaflet/dist/leaflet.css";
import clsx from "clsx";
import { MapPin } from "@/src/components/atoms/Icon/icons";
import { PIN_SIZE } from "@/src/config/map";
import { useGeolocation } from "@/src/hooks/useGeolocation";
import { DarkTiles } from "./DarkTiles";
import { LocateButton } from "./LocateButton";
import { UserLocationLayer } from "./UserLocationLayer";
import styles from "./map.module.css";

type LocationPickerProps = {
    initialCenter: LatLngTuple;
    hue: number;
    onCenterChange: (center: LatLngTuple) => void;
};

export default function LocationPicker({ initialCenter, hue, onCenterChange }: LocationPickerProps) {
    const geo = useGeolocation();
    const [following, setFollowing] = useState(true);
    const [startCenter] = useState<LatLngTuple>(() =>
        geo.status === "ready" ? [geo.position.lat, geo.position.lng] : initialCenter,
    );

    return (
        <div className={styles.picker}>
            <MapContainer
                center={startCenter}
                zoom={16}
                zoomControl={false}
                scrollWheelZoom="center"
                doubleClickZoom="center"
                touchZoom="center"
                className={styles.map}
            >
                <DarkTiles />
                <UserLocationLayer geo={geo} follow={following} onDetach={() => setFollowing(false)} />
                <CenterTracker onCenterChange={onCenterChange} />
            </MapContainer>

            <div className={clsx(styles.pin, styles.centerPin)} aria-hidden="true">
                <span className="pin-tint" style={{ "--pin-hue": hue }}>
                    <MapPin size={PIN_SIZE} />
                </span>
            </div>

            <LocateButton geo={geo} following={following} onFollow={() => setFollowing(true)} />
        </div>
    );
}

function CenterTracker({ onCenterChange }: Pick<LocationPickerProps, "onCenterChange">) {
    const map = useMap();

    useEffect(() => {
        function report() {
            const { lat, lng } = map.getCenter().wrap();
            onCenterChange([lat, lng]);
        }

        report();                  
        map.on("moveend", report); 
        return () => {
            map.off("moveend", report);
        };
    }, [map, onCenterChange]);

    return null;
}