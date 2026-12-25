import { useSyncExternalStore } from "react";

export type GeoPosition = {
    lat: number;
    lng: number;
    accuracy: number; // meters
};

export type GeoState =
    | { status: "unavailable"; reason: "unsupported" | "insecure" }
    | { status: "locating"; lastKnown: GeoPosition | null }
    | { status: "ready"; position: GeoPosition }
    | { status: "denied" }
    | { status: "error" };

const WATCH_OPTIONS: PositionOptions = {
    enableHighAccuracy: true,
    maximumAge: 10_000,
    timeout: 20_000,
};

const STOP_DELAY_MS = 60_000;
const STORAGE_KEY = "soundof:last-position";

const SERVER_SNAPSHOT: GeoState = { status: "locating", lastKnown: null };

let snapshot: GeoState | null = null;
let lastPosition: GeoPosition | null | undefined; // undefined = not read from storage yet
const listeners = new Set<() => void>();
let watchId: number | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let watchingPermission = false;

function canUseGeolocation() {
    return typeof window !== "undefined" && window.isSecureContext && "geolocation" in navigator;
}

function isGeoPosition(value: unknown): value is GeoPosition {
    return (
        typeof value === "object" &&
        value !== null &&
        "lat" in value &&
        typeof value.lat === "number" &&
        "lng" in value &&
        typeof value.lng === "number" &&
        "accuracy" in value &&
        typeof value.accuracy === "number"
    );
}

// the last fix survives reloads, so the map can open where the user was
function readLastPosition(): GeoPosition | null {
    if (lastPosition !== undefined) return lastPosition;
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const value: unknown = raw ? JSON.parse(raw) : null;
        lastPosition = isGeoPosition(value) ? value : null;
    } catch {
        lastPosition = null;
    }
    return lastPosition;
}

function rememberPosition(position: GeoPosition) {
    const rounded: GeoPosition = {
        lat: Math.round(position.lat * 1000) / 1000,
        lng: Math.round(position.lng * 1000) / 1000,
        accuracy: Math.max(position.accuracy, 100),
    };
    lastPosition = rounded;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rounded));
    } catch {
        // storage full or blocked: we just won't remember it
    }
}

function initialState(): GeoState {
    if (typeof window === "undefined" || !("geolocation" in navigator)) {
        return { status: "unavailable", reason: "unsupported" };
    }
    if (!window.isSecureContext) {
        return { status: "unavailable", reason: "insecure" };
    }
    return { status: "locating", lastKnown: readLastPosition() };
}

function publish(next: GeoState) {
    snapshot = next;
    for (const listener of listeners) listener();
}

function clearWatch() {
    if (watchId === null) return;
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
}

// once the user unblocks location in the browser settings, pick it up without a reload
function watchPermission() {
    if (watchingPermission || !("permissions" in navigator)) return;
    watchingPermission = true;

    navigator.permissions
        .query({ name: "geolocation" })
        .then((status) => {
            status.addEventListener("change", () => {
                if (status.state !== "denied" && listeners.size > 0) retryGeolocation();
            });
        })
        .catch(() => {
            watchingPermission = false;
        });
}

function startWatching() {
    if (watchId !== null || !canUseGeolocation()) return;

    watchId = navigator.geolocation.watchPosition(
        (pos) => {
            const position: GeoPosition = {
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                accuracy: pos.coords.accuracy,
            };
            rememberPosition(position);
            publish({ status: "ready", position });
        },
        (err) => {
            if (err.code === err.PERMISSION_DENIED) {
                clearWatch();
                publish({ status: "denied" });
                watchPermission();
            } else if (getSnapshot().status !== "ready") {
                publish({ status: "error" }); // a short loss of signal doesn't throw away a known position
            }
        },
        WATCH_OPTIONS,
    );
}

function stopWatching() {
    stopTimer = null;
    clearWatch();
}

export function retryGeolocation() {
    if (!canUseGeolocation()) return;
    clearWatch();
    if (getSnapshot().status !== "ready") publish({ status: "locating", lastKnown: readLastPosition() });
    startWatching();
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