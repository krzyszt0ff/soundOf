import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getProfilePins } from "@/src/api/server/profile";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { Button } from "@/src/components/atoms/Button/Button";
import { ChevronRight, SquareArrowRightExit } from "@/src/components/atoms/Icon/icons";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { Menu } from "@/src/components/molecules/Menu/Menu";
import { PinCard } from "@/src/components/molecules/PinCard/PinCard";
import { ShareButton } from "@/src/components/molecules/ShareButton/ShareButton";
import { formatCount } from "@/src/utils/format";
import { profileHref } from "@/src/utils/routes";
import styles from "./profile.module.css";

const PREVIEW_PINS = 4;

export default async function Profile() {
    const [user, pinPage] = await Promise.all([
        getCurrentUser(),
        getProfilePins("me", { sort: "newest", offset: 0, limit: PREVIEW_PINS }),
    ]);
    if (!user) redirect("/signout");
    const pins = pinPage?.pins ?? [];

    return (
        <PageTransition>
            <div className={styles.main}>
                <Menu
                    label="More options"
                    className={styles.menu}
                    items={[
                        {
                            label: "Log out",
                            href: "/signout",
                            icon: <SquareArrowRightExit size={18} />,
                            tone: "danger",
                        },
                    ]}
                />

                <div className={styles.profilePic}>
                    <div className={styles.avatarWrap}>
                        <Avatar src={user.avatarUrl} alt="Profile picture" className={styles.avatar} />
                        {user.avatarUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={user.avatarUrl} alt="" aria-hidden="true" className={styles.avatarGlow} />
                        )}
                    </div>
                </div>

                <div className={styles.nameGroup}>
                    <h1 className={styles.displayName}>{user.displayName ?? user.username}</h1>
                    <p className={styles.username}>{user.username}</p>
                </div>

                <div className={styles.profileButtons}>
                    <Button size="md" href="/profile/edit">edit profile</Button>
                    <ShareButton path={profileHref(user.username)} label="Copy link to profile" />
                </div>

                <div className={styles.userStats}>
                    <Link href="/profile/pins" className={styles.stat}>
                        <span className={styles.statValue}>{formatCount(user.pins)}</span>{" "}
                        <span className={styles.statLabel}>pins</span>
                    </Link>
                    <Link href="/profile/followers" className={styles.stat}>
                        <span className={styles.statValue}>{formatCount(user.followers)}</span>{" "}
                        <span className={styles.statLabel}>followers</span>
                    </Link>
                    <Link href="/profile/following" className={styles.stat}>
                        <span className={styles.statValue}>{formatCount(user.following)}</span>{" "}
                        <span className={styles.statLabel}>following</span>
                    </Link>
                </div>

                {user.bio && <p className={styles.bio}>{user.bio}</p>}

                <hr className={styles.divider} />

                <section className={styles.pins}>
                    <h2>
                        <Link href="/profile/pins" className={styles.sectionLink}>
                            pins <ChevronRight size={18} />
                        </Link>
                    </h2>

                    {pins.length > 0 ? (
                        <ul className={styles.pinList}>
                            {pins.map((pin) => (
                                <li key={pin.id}>
                                    <PinCard pin={pin} />
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className={styles.empty}>
                            No pins yet. <Link href="/">Drop your first one on the map</Link>
                        </p>
                    )}
                </section>
            </div>
        </PageTransition>
    );
}