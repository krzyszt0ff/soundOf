import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { env } from "@/src/config/env";
import type { CurrentUser } from "@/src/types/user";
import { storageUrl } from "../urls";


type ProfileResponse = {
    profile: {
        avatar_key: string | null;
        display_name: string | null;
        bio: string | null;
        user: { username: string };
        _count: { followers: number; following: number; pins: number };
    };
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
    const token = (await cookies()).get("token")?.value;
    if (!token) return null;

    try {
        const res = await fetch (`${env.NEXT_PUBLIC_SERVER_URL}/api/profile/me`, {
            headers: { Cookie: `token =${token}` },
            cache: "no-store",
        });
        if (!res.ok) return null;

        const { profile } = (await res.json()) as ProfileResponse;
        return {
            username: profile.user.username,
            displayName: profile.display_name,
            avatarUrl: storageUrl(profile.avatar_key),
            bio: profile.bio,
            followers: profile._count.followers,
            following: profile._count.following,
            pins: profile._count.pins,
        };
    } catch {
        return null;
    }
});