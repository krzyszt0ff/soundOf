import "server-only";
import { toProfileListItem, type ProfileListItem, type ServerProfileListItem, profilePinsPath, toPinPage, type PinPage, type PinPageQuery } from "@/src/api/profile";
import { serverFetch } from "./serverFetch";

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