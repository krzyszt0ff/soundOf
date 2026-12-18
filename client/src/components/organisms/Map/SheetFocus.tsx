import { useEffect, useRef } from "react";
import { useMap, useMapEvent } from "react-leaflet";
import { PIN_SIZE } from "@/src/config/map";

type SheetFocusProps = {
    lat: number;
    lng: number;
    sheetHeight: number;
};

export function SheetFocus({ lat, lng, sheetHeight }: SheetFocusProps) {
    const map = useMap();
    const detachedRef = useRef(false);

    useMapEvent("dragstart", () => {
        detachedRef.current = true;
    });

    useEffect(() => {
        if (detachedRef.current) return;

        const zoom = map.getZoom();
        const pinPoint = map.project([lat, lng], zoom);
        const offsetY = sheetHeight / 2 - PIN_SIZE / 2;
        const center = map.unproject(pinPoint.add([0, offsetY]), zoom);

        map.panTo(center, { animate: true });
    }, [map, lat, lng, sheetHeight]);

    return null;
}