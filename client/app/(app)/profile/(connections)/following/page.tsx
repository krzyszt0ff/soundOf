import { ConnectionsView } from "@/src/components/organisms/ConnectionsView/ConnectionsView";

export default function FollowingPage() {
    return (
        <ConnectionsView
            profileId="me"
            basePath="/profile"
            initial="following"
            emptyText={{ followers: "Nobody follows you yet.", following: "You're not following anyone yet." }}
        />
    );
}