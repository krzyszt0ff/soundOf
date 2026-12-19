import { redirect } from "next/navigation";
import { parsePinSort } from "@/src/api/profile";
import { getProfilePins } from "@/src/api/server/profile";
import { PinSortMenu } from "@/src/components/molecules/PinSortMenu/PinSortMenu";
import { PinFeed } from "@/src/components/organisms/PinFeed/PinFeed";
import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";
import { profileHref } from "@/src/utils/routes";
import { loadProfile } from "../loadProfile";

const PAGE_SIZE = 20;

export default async function UserPinsPage({ params, searchParams }: PageProps<"/u/[username]/pins">) {
    const [{ username }, query] = await Promise.all([params, searchParams]);
    const sort = parsePinSort(query.sort);

    const profile = await loadProfile(username);
    if (profile.isMe) redirect("/profile/pins");

    const firstPage = await getProfilePins(profile.id, { sort, offset: 0, limit: PAGE_SIZE });

    return (
        <ProfileSubpage
            title={`${profile.username}'s pins`}
            backHref={profileHref(profile.username)}
            action={<PinSortMenu sort={sort} />}
        >
            <PinFeed
                key={sort}
                profileId={profile.id}
                sort={sort}
                pageSize={PAGE_SIZE}
                initialPage={firstPage}
                emptyText="No pins you can see yet."
            />
        </ProfileSubpage>
    );
}