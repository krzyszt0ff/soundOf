import "server-only";
import { toPinSummary, type PinSummary, type ServerPinSummary } from "@/src/api/pins";
import { serverFetch } from "./serverFetch";

export async function getProfilePins(profileId: string, limit: number): Promise<PinSummary[]> {
    try {
        const res = await serverFetch(`/api/profile/${encodeURIComponent(profileId)}/pins?limit=${limit}`);
        if (!res.ok) return [];
        const json = (await res.json()) as { pins: ServerPinSummary[] };
        return json.pins.map(toPinSummary);
    } catch {
        return [];
    }
}