"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { MapContainer, TileLayer } from "react-leaflet";
import { LatLngTuple, Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { env } from "@/src/config/env";
import { Button } from "../../atoms/Button/Button";
import { PinsLayer } from "./PinsLayer";
import styles from "./map.module.css";

const START_POSITION: LatLngTuple = [53.1325, 23.1688];

const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors ' +
    '&copy; <a href="https://carto.com/attributions">CARTO</a>';

export default function MapView(){
    const router = useRouter();
    const mapRef = useRef<LeafletMap | null>(null);

    function handleDropPin() {
        const center = mapRef.current?.getCenter();
        const query = center
            ? `?lat=${center.lat.toFixed(5)}&lng=${center.lng.toFixed(5)}`
            : "";
        router.push(`/drop${query}`);
    }

    return (
        <div className={styles.mapShell}>
            <MapContainer
                ref={mapRef}
                center={START_POSITION}
                zoom={13}
                zoomControl={false}
                className={styles.map}
            >
                <TileLayer
                    url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${env.NEXT_PUBLIC_CARTO_KEY}`}
                    attribution={ATTRIBUTION}
                    maxZoom={20}
                />
                <PinsLayer />
            </MapContainer>

            <div className={styles.mapActions}>
                <Button size="lg" onClick={handleDropPin}>drop a pin</Button>
            </div>
        </div>
    );
}