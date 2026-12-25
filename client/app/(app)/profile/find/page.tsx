import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";
import { UserSearch } from "@/src/components/organisms/UserSearch/UserSearch";

export default function FindPeoplePage() {
    return (
        <ProfileSubpage fill title="find people" backHref="/profile/following" backLabel="Back to connections">
            <UserSearch />
        </ProfileSubpage>
    );
}