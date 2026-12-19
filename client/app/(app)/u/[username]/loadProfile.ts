import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getPublicProfile } from "@/src/api/server/profile";

export const loadProfile = cache(async (username: string) => {
    const profile = await getPublicProfile(username);
    if (!profile) notFound();
    return profile;
});