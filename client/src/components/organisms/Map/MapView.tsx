"use client";

import { MapContainer, TileLayer } from "react-leaflet";
import type { LatLngTuple } from "leaflet";
import "leaflet/dist/leaflet.css";
import { env } from "@/src/config/env";
import styles from "./map.module.css";
import { PinsLayer } from "./PinsLayer";

const START_POSITION: LatLngTuple = [53.1325, 23.1688];

const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors ' +
    '&copy; <a href="https://carto.com/attributions">CARTO</a>';

export default function MapView(){
    return (
        <MapContainer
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
    );
}