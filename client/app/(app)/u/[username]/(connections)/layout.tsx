import type { ReactNode } from "react";
import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";
import { profileHref } from "@/src/utils/routes";
import { loadProfile } from "../loadProfile";

type Props = {
    children: ReactNode;
    params: Promise<{ username: string }>;
};

export default async function UserConnectionsLayout({ children, params }: Props) {
    const { username } = await params;
    const profile = await loadProfile(username);

    return (
        <ProfileSubpage fill title={profile.username} backHref={profileHref(profile.username)}>
            {children}
        </ProfileSubpage>
    );
}