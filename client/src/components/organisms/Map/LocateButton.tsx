import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { LocateFixed, LocateOff } from "@/src/components/atoms/Icon/icons";
import type { GeoState } from "@/src/hooks/useGeolocation";
import styles from "./map.module.css";

function locateLabel(geo: GeoState): string {
    switch (geo.status) {
        case "ready":       return "Follow my location";
        case "locating":    return "Finding your location…";
        case "denied":      return "Location access is blocked in your browser settings";
        case "error":       return "Couldn't get your location";
        case "unavailable": return geo.reason === "insecure"
            ? "Location needs a secure (HTTPS) connection"
            : "Your browser doesn't support location";
    }
}

type LocateButtonProps = {
    geo: GeoState;
    following: boolean;
    onFollow: () => void;
};

export function LocateButton({ geo, following, onFollow }: LocateButtonProps) {
    const label = locateLabel(geo);
    const ready = geo.status === "ready";
    const off = geo.status === "denied" || geo.status === "unavailable";

    return (
        <IconButton
            label={label}
            title={label}
            icon={off ? <LocateOff size={20} /> : <LocateFixed size={20} />}
            aria-pressed={ready ? following : undefined}
            disabled={!ready}
            onClick={onFollow}
            className={styles.locateButton}
        />
    );
}