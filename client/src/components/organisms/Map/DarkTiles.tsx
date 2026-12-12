import { TileLayer } from "react-leaflet";
import { env } from "@/src/config/env";
import styles from "./map.module.css";


const ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors ' +
    '&copy; <a href="https://carto.com/attributions">CARTO</a>';

export function DarkTiles() {
    return (
        <TileLayer
            url={`https://basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}{r}.png?key=${env.NEXT_PUBLIC_CARTO_KEY}`}
            attribution={ATTRIBUTION}
            maxZoom={20}
        />
    );
}