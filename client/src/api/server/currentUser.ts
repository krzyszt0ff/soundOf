import "server-only";
import { cache } from "react";
import type { CurrentUser } from "@/src/types/user";
import { storageUrl } from "../urls";
import { serverFetch } from "./serverFetch";
import { toLevel, type ServerLevel } from "../profile";

type ProfileResponse = {
    profile: {
        avatar_key: string | null;
        display_name: string | null;
        bio: string | null;
        user: { username: string };
        _count: { followers: number; following: number; pins: number };
        level: ServerLevel;
    };
};

export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {

    try {
        const res = await serverFetch("/api/profile/me");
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
            level: toLevel(profile.level),
        };
    } catch {
        return null;
    }
});