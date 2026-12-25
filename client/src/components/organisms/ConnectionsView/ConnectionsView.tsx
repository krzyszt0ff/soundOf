import { getFollowList } from "@/src/api/server/profile";
import { FollowList } from "@/src/components/organisms/FollowList/FollowList";
import { SwipeTabs } from "@/src/components/organisms/SwipeTabs/SwipeTabs";
import { FollowRelationsProvider } from "@/src/components/providers/FollowRelationsProvider";

type ConnectionsViewProps = {
    profileId: string;
    basePath: string;
    initial: "followers" | "following";
    emptyText: { followers: string; following: string };
};

export async function ConnectionsView({ profileId, basePath, initial, emptyText }: ConnectionsViewProps) {
    const [followers, following] = await Promise.all([
        getFollowList(profileId, "followers"),
        getFollowList(profileId, "following"),
    ]);

    const relations = Object.fromEntries(
        [...(followers ?? []), ...(following ?? [])].map((user) => [
            user.id,
            { followedByMe: user.followedByMe, followsMe: user.followsMe },
        ]),
    );

    return (
        <FollowRelationsProvider initial={relations}>
            <SwipeTabs
                label="Connections"
                initialIndex={initial === "followers" ? 0 : 1}
                tabs={[
                    {
                        id: "followers",
                        label: "followers",
                        href: `${basePath}/followers`,
                        content: <FollowList users={followers} emptyText={emptyText.followers} />,
                    },
                    {
                        id: "following",
                        label: "following",
                        href: `${basePath}/following`,
                        content: <FollowList users={following} emptyText={emptyText.following} />,
                    },
                ]}
            />
        </FollowRelationsProvider>
    );
}