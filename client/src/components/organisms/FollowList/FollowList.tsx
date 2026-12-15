import type { ProfileListItem } from "@/src/api/profile";
import { FollowButton } from "@/src/components/molecules/FollowButton/FollowButton";
import { ProfileRow } from "@/src/components/molecules/ProfileRow/ProfileRow";
import styles from "./followList.module.css";

type FollowListProps = {
    users: ProfileListItem[] | null;
    emptyText: string;
};

export function FollowList({ users, emptyText }: FollowListProps) {
    if (users === null) return <p className={styles.message}>Couldn&apos;t load this list.</p>;
    if (users.length === 0) return <p className={styles.message}>{emptyText}</p>;

    return (
        <ul className={styles.list}>
            {users.map((user) => (
                <li key={user.id}>
                    <ProfileRow
                        username={user.username}
                        displayName={user.displayName}
                        avatarUrl={user.avatarUrl}
                        action={
                            user.isMe ? null : (
                                <FollowButton
                                    profileId={user.id}
                                    username={user.username}
                                    initial={{ followedByMe: user.followedByMe, followsMe: user.followsMe }}
                                />
                            )
                        }
                    />
                </li>
            ))}
        </ul>
    );
}