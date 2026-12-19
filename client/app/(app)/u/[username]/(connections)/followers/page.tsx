import { redirect } from "next/navigation";
import { ConnectionsView } from "@/src/components/organisms/ConnectionsView/ConnectionsView";
import { profileHref } from "@/src/utils/routes";
import { loadProfile } from "../../loadProfile";

export default async function UserFollowersPage({ params }: PageProps<"/u/[username]/followers">) {
    const { username } = await params;
    const profile = await loadProfile(username);
    if (profile.isMe) redirect("/profile/followers");

    return (
        <ConnectionsView
            profileId={profile.id}
            basePath={profileHref(profile.username)}
            initial="followers"
            emptyText={{ followers: "No followers yet.", following: "Not following anyone yet." }}
        />
    );
}