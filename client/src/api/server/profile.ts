import "server-only";
import { toPinSummary, type PinSummary, type ServerPinSummary } from "@/src/api/pins";
import { toProfileListItem, type ProfileListItem, type ServerProfileListItem } from "@/src/api/profile";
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

export type FollowDirection = "followers" | "following";

export async function getFollowList(profileId: string, direction: FollowDirection): Promise<ProfileListItem[] | null> {
    try {
        const res = await serverFetch(`/api/profile/${encodeURIComponent(profileId)}/${direction}?limit=100`);
        if (!res.ok) return null;
        const json = (await res.json()) as { users: ServerProfileListItem[] };
        return json.users.map(toProfileListItem);
    } catch {
        return null;
    }
}