import Link from "next/link";
import type { ReactNode } from "react";
import type { PinSummary } from "@/src/api/pins";
import type { CurrentUser } from "@/src/types/user";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { ChevronRight } from "@/src/components/atoms/Icon/icons";
import { PinCard } from "@/src/components/molecules/PinCard/PinCard";
import { formatCount } from "@/src/utils/format";
import { LevelBar } from "../../molecules/LevelBar/LevelBar";
import styles from "./profileView.module.css";

export type ProfileSummary = Pick<
    CurrentUser,
    "username" | "displayName" | "avatarUrl" | "bio" | "followers" | "following" | "pins" | "level"
>;

type ProfileViewProps = {
    profile: ProfileSummary;
    pins: PinSummary[];
    basePath: string;
    actions: ReactNode;
    menu?: ReactNode;
    badge?: ReactNode;
    emptyPinsText: ReactNode;
};

export function ProfileView({ profile, pins, basePath, actions, menu, badge, emptyPinsText }: ProfileViewProps) {
    return (
        <div className={styles.main}>
            <div className={styles.menu}>{menu}</div>

            <div className={styles.profilePic}>
                <div className={styles.avatarWrap}>
                    <Avatar src={profile.avatarUrl} alt="Profile picture" className={styles.avatar} />
                    {profile.avatarUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={profile.avatarUrl} alt="" aria-hidden="true" className={styles.avatarGlow} />
                    )}
                </div>
            </div>

            <div className={styles.nameGroup}>
                <h1 className={styles.displayName}>{profile.displayName ?? profile.username}</h1>
                <p className={styles.username}>{profile.username}</p>
                {badge}
            </div>

            <LevelBar level={profile.level} />

            <div className={styles.profileButtons}>{actions}</div>

            <div className={styles.userStats}>
                <Link href={`${basePath}/pins`} className={styles.stat}>
                    <span className={styles.statValue}>{formatCount(profile.pins)}</span>{" "}
                    <span className={styles.statLabel}>pins</span>
                </Link>
                <Link href={`${basePath}/followers`} className={styles.stat}>
                    <span className={styles.statValue}>{formatCount(profile.followers)}</span>{" "}
                    <span className={styles.statLabel}>followers</span>
                </Link>
                <Link href={`${basePath}/following`} className={styles.stat}>
                    <span className={styles.statValue}>{formatCount(profile.following)}</span>{" "}
                    <span className={styles.statLabel}>following</span>
                </Link>
            </div>

            {profile.bio && <p className={styles.bio}>{profile.bio}</p>}

            <hr className={styles.divider} />

            <section className={styles.pins}>
                <h2>
                    <Link href={`${basePath}/pins`} className={styles.sectionLink}>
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
                    <p className={styles.empty}>{emptyPinsText}</p>
                )}
            </section>
        </div>
    );
}