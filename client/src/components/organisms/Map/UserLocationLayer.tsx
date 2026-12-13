import { useEffect } from "react";
import { Circle, Marker, useMap, useMapEvents } from "react-leaflet";
import { divIcon } from "leaflet";
import type { GeoState } from "@/src/hooks/useGeolocation";
import styles from "./map.module.css";

const USER_DOT_SIZE = 18;

const userIcon = divIcon({
    className: styles.userLocation,
    html: "",
    iconSize: [USER_DOT_SIZE, USER_DOT_SIZE],
    iconAnchor: [USER_DOT_SIZE / 2, USER_DOT_SIZE / 2],
});

type UserLocationLayerProps = {
    geo: GeoState;
    follow: boolean;
    onDetach: () => void;
};

export function UserLocationLayer({ geo, follow, onDetach }: UserLocationLayerProps) {
    const map = useMap();

    useMapEvents({
        dragstart: onDetach,
        popupopen: onDetach,
    });

    useEffect(() => {
        if (!follow || geo.status !== "ready") return;
        map.panTo([geo.position.lat, geo.position.lng]);
    }, [follow, geo, map]);

    if (geo.status !== "ready") return null;
    const { lat, lng, accuracy } = geo.position;

    return (
        <>
            <Circle
                center={[lat, lng]}
                radius={accuracy}
                interactive={false}
                pathOptions={{ className: styles.userAccuracy }}
            />
            <Marker
                position={[lat, lng]}
                icon={userIcon}
                interactive={false}
                keyboard={false}
                zIndexOffset={1000}
            />
        </>
    );
}