"use client";

import dynamic from "next/dynamic";
import styles from "./map.module.css";

const MapView = dynamic(() => import("./MapView"), {
    ssr: false,
    loading: () => <div className={styles.placeholder} />,
});

export function MapLoader() {
    return <MapView />;
}