import { env } from "@/src/config/env";

export type UploadAvatarResult =
  | { ok: true; avatarUrl: string }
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
    if (res.ok && data?.avatar_url) return { ok: true, avatarUrl: data.avatar_url };
    return { ok: false, error: data?.error ?? "Could not upload image" };
  } catch {
    return { ok: false, error: "Network error - try again" };
  }
}