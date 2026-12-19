import { redirect } from "next/navigation";
import { getProfilePins } from "@/src/api/server/profile";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { FollowButton } from "@/src/components/molecules/FollowButton/FollowButton";
import { ShareButton } from "@/src/components/molecules/ShareButton/ShareButton";
import { ProfileView } from "@/src/components/organisms/ProfileView/ProfileView";
import { profileHref } from "@/src/utils/routes";
import { loadProfile } from "./loadProfile";
import styles from "@/src/components/organisms/ProfileView/profileView.module.css";

const PREVIEW_PINS = 4;

export default async function UserProfilePage({ params }: PageProps<"/u/[username]">) {
    const { username } = await params;
    const profile = await loadProfile(username);
    if (profile.isMe) redirect("/profile");

    const pinPage = await getProfilePins(profile.id, { sort: "newest", offset: 0, limit: PREVIEW_PINS });
    const name = profile.displayName ?? profile.username;

    return (
        <PageTransition>
            <ProfileView
                profile={profile}
                pins={pinPage?.pins ?? []}
                basePath={profileHref(profile.username)}
                badge={
                    profile.followsMe && !profile.followedByMe
                        ? <span className={styles.badge}>follows you</span>
                        : undefined
                }
                actions={
                    <>
                        <FollowButton
                            profileId={profile.id}
                            username={profile.username}
                            initial={{ followedByMe: profile.followedByMe, followsMe: profile.followsMe }}
                            size="md"
                            refreshAfterChange
                        />
                        <ShareButton path={profileHref(profile.username)} label="Copy link to profile" />
                    </>
                }
                emptyPinsText={`${name} hasn't dropped any pins you can see yet.`}
            />
        </PageTransition>
    );
}