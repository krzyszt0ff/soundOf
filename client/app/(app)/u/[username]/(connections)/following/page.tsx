import { redirect } from "next/navigation";
import { ConnectionsView } from "@/src/components/organisms/ConnectionsView/ConnectionsView";
import { profileHref } from "@/src/utils/routes";
import { loadProfile } from "../../loadProfile";

export default async function UserFollowingPage({ params }: PageProps<"/u/[username]/following">) {
    const { username } = await params;
    const profile = await loadProfile(username);
    if (profile.isMe) redirect("/profile/following");

    return (
        <ConnectionsView
            profileId={profile.id}
            basePath={profileHref(profile.username)}
            initial="following"
            emptyText={{ followers: "No followers yet.", following: "Not following anyone yet." }}
        />
    );
}