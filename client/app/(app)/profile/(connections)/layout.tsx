import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";

export default async function ConnectionsLayout({ children }: { children: ReactNode }) {
    const user = await getCurrentUser();
    if (!user) redirect("/signout");

    return (
        <ProfileSubpage fill title={user.username} backHref="/profile">
            {children}
        </ProfileSubpage>
    );
}