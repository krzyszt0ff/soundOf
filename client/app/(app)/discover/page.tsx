import { FeedView } from "@/src/components/organisms/FeedView/FeedView";
import { LocationGate } from "@/src/components/organisms/LocationGate/LocationGate";

export default function Discover() {
    return (
        <LocationGate>
            <FeedView />
        </LocationGate>
    );
}