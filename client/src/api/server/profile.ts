import "server-only";
import { toProfileListItem, type ProfileListItem, type ServerProfileListItem, profilePinsPath, toPinPage, type PinPage, type PinPageQuery, toPublicProfile, type ServerPublicProfile } from "@/src/api/profile";
import { serverFetch } from "./serverFetch";
import type { PublicProfile } from "@/src/types/user";

export async function getProfilePins(profileId: string, query: PinPageQuery): Promise<PinPage | null> {
    try {
        const res = await serverFetch(profilePinsPath(profileId, query));
        if (!res.ok) return null;
        return toPinPage(await res.json());
    } catch {
        return null;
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

export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
    const res = await serverFetch(`/api/profile/u/${encodeURIComponent(username)}`);
    if (res.status === 404 || res.status === 400) return null;
    if (!res.ok) throw new Error(`Profile request failed: ${res.status}`);

    const json = (await res.json()) as { profile: ServerPublicProfile };
    return toPublicProfile(json.profile);
}