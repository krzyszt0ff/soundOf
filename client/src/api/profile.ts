import { env } from "@/src/config/env";
import { storageUrl } from "./urls";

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