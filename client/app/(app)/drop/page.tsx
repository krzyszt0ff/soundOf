import type { LatLngTuple } from "leaflet";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { DropPinForm } from "@/src/components/organisms/DropPinForm/DropPinForm";
import { DEFAULT_CENTER } from "@/src/config/map";
import { parseCoord } from "@/src/utils/coords";

export default async function DropPinPage({ searchParams }: PageProps<"/drop">) {
    const { lat, lng } = await searchParams;
    const parsedLat = parseCoord(lat, 90);
    const parsedLng = parseCoord(lng, 180);

    const initialCenter: LatLngTuple =
        parsedLat !== null && parsedLng !== null ? [parsedLat, parsedLng] : DEFAULT_CENTER;

    return (
        <PageTransition>
            <DropPinForm initialCenter={initialCenter} />
        </PageTransition>
    );
}