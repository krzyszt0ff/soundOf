"use client";

import type { ReactNode } from "react";
import { Button } from "@/src/components/atoms/Button/Button";
import { LoaderCircle, LocateOff } from "@/src/components/atoms/Icon/icons";
import { retryGeolocation, useGeolocation, type GeoState } from "@/src/hooks/useGeolocation";
import styles from "./locationGate.module.css";

type LocationGateProps = {
    children: ReactNode;
    // show the content from the remembered position while a fresh one is on its way
    allowLastKnown?: boolean;
};

export function LocationGate({ children, allowLastKnown = false }: LocationGateProps) {
    const geo = useGeolocation();

    if (geo.status === "ready") return children;
    if (geo.status === "locating" && allowLastKnown && geo.lastKnown) return children;

    return <LocationScreen geo={geo} />;
}

type LocationProblem = Exclude<GeoState, { status: "ready" } | { status: "locating" }>;

function describeProblem(geo: LocationProblem): { title: string; text: string; canRetry: boolean } {
    switch (geo.status) {
        case "denied":
            return {
                title: "Location is blocked",
                text: "soundOf needs your location to show music pinned around you. Allow location for this site in your browser settings (the icon next to the address bar), then try again.",
                canRetry: true,
            };
        case "error":
            return {
                title: "Couldn't find you",
                text: "Your device didn't return a location. Check that location services are turned on, then try again.",
                canRetry: true,
            };
        case "unavailable":
            return geo.reason === "insecure"
                ? {
                      title: "Secure connection needed",
                      text: "Browsers only share your location over HTTPS. Open soundOf through a secure address.",
                      canRetry: false,
                  }
                : {
                      title: "Location not supported",
                      text: "This browser can't share your location. Try a different browser.",
                      canRetry: false,
                  };
    }
}

function LocationScreen({ geo }: { geo: Exclude<GeoState, { status: "ready" }> }) {
    if (geo.status === "locating") {
        return (
            <div className={styles.screen} role="status">
                <LoaderCircle size={40} className={styles.spin} aria-hidden="true" />
                <p className={styles.title}>Finding your location…</p>
                <p className={styles.text}>If your browser asks, allow location access.</p>
            </div>
        );
    }

    const { title, text, canRetry } = describeProblem(geo);

    return (
        <div className={styles.screen}>
            <LocateOff size={40} className={styles.icon} aria-hidden="true" />
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.text}>{text}</p>
            {canRetry && (
                <Button size="sm" variant="secondary" onClick={retryGeolocation}>
                    try again
                </Button>
            )}
        </div>
    );
}