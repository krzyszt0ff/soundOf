import { env } from "@/src/config/env";
import { storageUrl } from "./urls";
import { toPinSummary, type PinSummary, type ServerPinSummary } from "./pins";
import { parseApiError, type FieldErrors } from "./errors";
import type { Level, PublicProfile } from "@/src/types/user";

export type UploadAvatarResult =
  | { ok: true }
  | { ok: false; error: string };

export async function uploadAvatar(file: File): Promise<UploadAvatarResult> {
  const formData = new FormData();
  formData.append("avatar", file);

  try {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/me/avatar`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    const data = await res.json().catch(() => null);
    if (res.ok) return { ok: true };
    return { ok: false, error: data?.error ?? "Could not upload image" };
  } catch {
    return { ok: false, error: "Network error - try again" };
  }
}

export type FollowRelation = {
    followedByMe: boolean;
    followsMe: boolean;
};

export type ProfileListItem = FollowRelation & {
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    isMe: boolean;
};

export type ServerProfileListItem = {
    id: string;
    display_name: string | null;
    avatar_key: string | null;
    user: { username: string };
    is_me: boolean;
    followed_by_me: boolean;
    follows_me: boolean;
};

export type ServerLevel = {
    xp: number;
    level: number;
    level_start: number;
    next_level_at: number;
};

export function toLevel(l: ServerLevel): Level {
    return { level: l.level, xp: l.xp, levelStart: l.level_start, nextLevelAt: l.next_level_at };
}

export function toProfileListItem(p: ServerProfileListItem): ProfileListItem {
    return {
        id: p.id,
        username: p.user.username,
        displayName: p.display_name,
        avatarUrl: storageUrl(p.avatar_key),
        isMe: p.is_me,
        followedByMe: p.followed_by_me,
        followsMe: p.follows_me,
    };
}

export async function searchProfiles(query: string, signal?: AbortSignal): Promise<ProfileListItem[]> {
    const params = new URLSearchParams({ q: query });
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/search?${params}`, {
        signal,
        credentials: "include",
    });
    if (!res.ok) throw new Error(`Profile search failed: ${res.status}`);

    const json = (await res.json()) as { profiles: ServerProfileListItem[] };
    return json.profiles.map(toProfileListItem);
}

export async function setFollowing(profileId: string, follow: boolean): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/${encodeURIComponent(profileId)}/follow`, {
            method: follow ? "POST" : "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}

export const PIN_SORTS = ["newest", "oldest", "likes", "comments"] as const;
export type PinSort = (typeof PIN_SORTS)[number];

export function isPinSort(value: string): value is PinSort {
    return (PIN_SORTS as readonly string[]).includes(value);
}

export type PinPageQuery = {
    sort: PinSort;
    offset: number;
    limit: number;
};

export type PinPage = {
    pins: PinSummary[];
    hasMore: boolean;
};

type ServerPinPage = {
    pins: ServerPinSummary[];
    has_more: boolean;
};

export function profilePinsPath(profileId: string, { sort, offset, limit }: PinPageQuery): string {
    const params = new URLSearchParams({ sort, offset: String(offset), limit: String(limit) });
    return `/api/profile/${encodeURIComponent(profileId)}/pins?${params}`;
}

export function toPinPage(json: ServerPinPage): PinPage {
    return { pins: json.pins.map(toPinSummary), hasMore: json.has_more };
}

export async function fetchProfilePins(
    profileId: string,
    query: PinPageQuery,
    signal?: AbortSignal,
): Promise<PinPage> {
    const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}${profilePinsPath(profileId, query)}`, {
        signal,
        credentials: "include",
    });
    if (!res.ok) throw new Error(`Pins request failed: ${res.status}`);
    return toPinPage((await res.json()) as ServerPinPage);
}

const PROFILE_FIELDS = ["display_name", "username", "bio"] as const;
export type ProfileFieldErrors = FieldErrors<(typeof PROFILE_FIELDS)[number]>;

export type ProfileUpdate = {
    displayName: string;
    username: string;
    bio: string;
};

export type ProfileUpdateResult =
    | { ok: true }
    | { ok: false; error: string | null; fieldErrors: ProfileFieldErrors };

export async function updateProfile(data: ProfileUpdate): Promise<ProfileUpdateResult> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/me`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
                display_name: data.displayName,
                username: data.username,
                bio: data.bio,
            }),
        });
        if (res.ok) return { ok: true };

        const json = await res.json().catch(() => null);
        return { ok: false, ...parseApiError(json?.error, PROFILE_FIELDS) };
    } catch {
        return { ok: false, error: "Network error - try again", fieldErrors: {} };
    }
}

export async function removeAvatar(): Promise<boolean> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/me/avatar`, {
            method: "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}

export type ServerPublicProfile = {
    id: string;
    username: string;
    display_name: string | null;
    avatar_key: string | null;
    bio: string | null;
    _count: { followers: number; following: number; pins: number };
    is_me: boolean;
    followed_by_me: boolean;
    follows_me: boolean;
    level: ServerLevel;
};

export function toPublicProfile(p: ServerPublicProfile): PublicProfile {
    return {
        id: p.id,
        username: p.username,
        displayName: p.display_name,
        avatarUrl: storageUrl(p.avatar_key),
        bio: p.bio,
        followers: p._count.followers,
        following: p._count.following,
        pins: p._count.pins,
        isMe: p.is_me,
        followedByMe: p.followed_by_me,
        followsMe: p.follows_me,
        level: toLevel(p.level),
    };
}

export function parsePinSort(value: string | string[] | undefined): PinSort {
    return typeof value === "string" && isPinSort(value) ? value : "newest";
}