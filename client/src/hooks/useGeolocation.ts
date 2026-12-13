import { useSyncExternalStore } from "react";

export type GeoPosition = {
    lat: number;
    lng: number;
    accuracy: number; // meters
};

export type GeoState =
    | { status: "unavailable"; reason: "unsupported" | "insecure" }
    | { status: "locating" }
    | { status: "ready"; position: GeoPosition }
    | { status: "denied" }
    | { status: "error" };

const WATCH_OPTIONS: PositionOptions = {
    enableHighAccuracy: true,
    maximumAge: 10_000,
    timeout: 20_000,
};

const STOP_DELAY_MS = 60_000;

const SERVER_SNAPSHOT: GeoState = { status: "locating" };

let snapshot: GeoState | null = null;
const listeners = new Set<() => void>();
let watchId: number | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;

function canUseGeolocation() {
    return typeof window !== "undefined" && window.isSecureContext && "geolocation" in navigator;
}

function initialState(): GeoState {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
        return { status: "unavailable", reason: "unsupported" };
    }
    if (!window.isSecureContext) {
        return { status: "unavailable", reason: "insecure" };
    }
    return { status: "locating" };
}

function publish(next: GeoState) {
    snapshot = next;
    for (const listener of listeners) listener();
}

function startWatching() {
    if (watchId !== null || !canUseGeolocation()) return;

    watchId = navigator.geolocation.watchPosition(
        (pos) => {
            publish({
                status: "ready",
                position: {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                    accuracy: pos.coords.accuracy,
                },
            });
        },
        (err) => {
            if (err.code === err.PERMISSION_DENIED) {
                publish({ status: "denied" });
            } else if (getSnapshot().status !== "ready") {
                publish({ status: "error" }); // chwilowy brak sygnału nie kasuje znanej pozycji
            }
        },
        WATCH_OPTIONS,
    );
}

function stopWatching() {
    stopTimer = null;
    if (watchId === null) return;
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
}

function subscribe(listener: () => void) {
    listeners.add(listener);
    if (stopTimer !== null) {
        clearTimeout(stopTimer);
        stopTimer = null;
    }
    startWatching();

    return () => {
        listeners.delete(listener);
        if (listeners.size === 0) {
            stopTimer = setTimeout(stopWatching, STOP_DELAY_MS);
        }
    };
}

function getSnapshot(): GeoState {
    snapshot ??= initialState();
    return snapshot;
}

function getServerSnapshot(): GeoState {
    return SERVER_SNAPSHOT;
}

export function useGeolocation(): GeoState {
    return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}