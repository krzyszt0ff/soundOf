import { getFollowList } from "@/src/api/server/profile";
import { FollowList } from "@/src/components/organisms/FollowList/FollowList";
import { SwipeTabs } from "@/src/components/organisms/SwipeTabs/SwipeTabs";

type ConnectionsViewProps = {
    initial: "followers" | "following";
};

export async function ConnectionsView({ initial }: ConnectionsViewProps) {
    const [followers, following] = await Promise.all([
        getFollowList("me", "followers"),
        getFollowList("me", "following"),
    ]);

    return (
        <SwipeTabs
            label="Connections"
            initialIndex={initial === "followers" ? 0 : 1}
            tabs={[
                {
                    id: "followers",
                    label: "followers",
                    href: "/profile/followers",
                    content: <FollowList users={followers} emptyText="Nobody follows you yet." />,
                },
                {
                    id: "following",
                    label: "following",
                    href: "/profile/following",
                    content: <FollowList users={following} emptyText="You're not following anyone yet." />,
                },
            ]}
        />
    );
}