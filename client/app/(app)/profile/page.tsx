import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getProfilePins } from "@/src/api/server/profile";
import { Button } from "@/src/components/atoms/Button/Button";
import { SquareArrowRightExit } from "@/src/components/atoms/Icon/icons";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { Menu } from "@/src/components/molecules/Menu/Menu";
import { ShareButton } from "@/src/components/molecules/ShareButton/ShareButton";
import { ProfileView } from "@/src/components/organisms/ProfileView/ProfileView";
import { profileHref } from "@/src/utils/routes";

const PREVIEW_PINS = 4;

export default async function Profile() {
    const [user, pinPage] = await Promise.all([
        getCurrentUser(),
        getProfilePins("me", { sort: "newest", offset: 0, limit: PREVIEW_PINS }),
    ]);
    if (!user) redirect("/signout");

    return (
        <PageTransition>
            <ProfileView
                profile={user}
                pins={pinPage?.pins ?? []}
                basePath="/profile"
                menu={
                    <Menu
                        label="More options"
                        items={[
                            { label: "Log out", href: "/signout", icon: <SquareArrowRightExit size={18} />, tone: "danger" },
                        ]}
                    />
                }
                actions={
                    <>
                        <Button size="md" href="/profile/edit">edit profile</Button>
                        <ShareButton path={profileHref(user.username)} label="Copy link to profile" />
                    </>
                }
                emptyPinsText={
                    <>No pins yet. <Link href="/">Drop your first one on the map</Link></>
                }
            />
        </PageTransition>
    );
}