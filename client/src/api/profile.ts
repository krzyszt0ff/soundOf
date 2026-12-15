import { env } from "@/src/config/env";
import { storageUrl } from "./urls";
import { toPinSummary, type PinSummary, type ServerPinSummary } from "./pins";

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