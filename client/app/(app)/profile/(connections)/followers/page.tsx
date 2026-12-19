import { ConnectionsView } from "@/src/components/organisms/ConnectionsView/ConnectionsView";

export default function FollowersPage() {
    return (
        <ConnectionsView
            profileId="me"
            basePath="/profile"
            initial="followers"
            emptyText={{ followers: "Nobody follows you yet.", following: "You're not following anyone yet." }}
        />
    );
}