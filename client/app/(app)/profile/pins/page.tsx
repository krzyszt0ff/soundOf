import { redirect } from "next/navigation";
import { parsePinSort } from "@/src/api/profile";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getProfilePins } from "@/src/api/server/profile";
import { PinSortMenu } from "@/src/components/molecules/PinSortMenu/PinSortMenu";
import { PinFeed } from "@/src/components/organisms/PinFeed/PinFeed";
import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";

const PAGE_SIZE = 20;

export default async function ProfilePinsPage({ searchParams }: PageProps<"/profile/pins">) {
    const sort = parsePinSort((await searchParams).sort);

    const [user, firstPage] = await Promise.all([
        getCurrentUser(),
        getProfilePins("me", { sort, offset: 0, limit: PAGE_SIZE }),
    ]);
    if (!user) redirect("/signout");

    return (
        <ProfileSubpage title={`${user.username}'s pins`} backHref="/profile" action={<PinSortMenu sort={sort} />}>
            <PinFeed
                key={sort}
                profileId="me"
                sort={sort}
                pageSize={PAGE_SIZE}
                initialPage={firstPage}
                emptyText="No pins yet. Drop your first one on the map!"
            />
        </ProfileSubpage>
    );
}