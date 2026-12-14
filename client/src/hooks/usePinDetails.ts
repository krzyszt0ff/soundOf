import { useEffect, useState } from "react";
import { fetchPinDetails, PinNotFoundError, type PinDetails } from "@/src/api/pins";

export type PinDetailsState =
    | { status: "loading" }
    | { status: "ready"; pin: PinDetails }
    | { status: "notFound" }
    | { status: "error" };

type Result = Exclude<PinDetailsState, { status: "loading" }> & { id: string };

export function usePinDetails(pinId: string): PinDetailsState {
    const [result, setResult] = useState<Result | null>(null);

    useEffect(() => {
        const controller = new AbortController();

        fetchPinDetails(pinId, controller.signal)
            .then((pin) => setResult({ id: pinId, status: "ready", pin }))
            .catch((err) => {
                if (controller.signal.aborted) return;
                setResult({ id: pinId, status: err instanceof PinNotFoundError ? "notFound" : "error" });
            });

        return () => controller.abort();
    }, [pinId]);

    if (!result || result.id !== pinId) return { status: "loading" };
    return result;
}