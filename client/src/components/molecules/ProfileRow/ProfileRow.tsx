import Link from "next/link";
import type { ReactNode } from "react";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { profileHref } from "@/src/utils/routes";
import styles from "./profileRow.module.css";

type ProfileRowProps = {
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    action?: ReactNode;
};

export function ProfileRow({ username, displayName, avatarUrl, action }: ProfileRowProps) {
    const href = profileHref(username);

    return (
        <div className={styles.row}>
            <Link href={href} tabIndex={-1} aria-hidden="true" className={styles.avatarLink}>
                <Avatar src={avatarUrl} alt="" className={styles.avatar} />
            </Link>
            <Link href={href} className={styles.names}>
                <span className={styles.displayName}>{displayName ?? username}</span>
                <span className={styles.username}>{username}</span>
            </Link>
            {action}
        </div>
    );
}