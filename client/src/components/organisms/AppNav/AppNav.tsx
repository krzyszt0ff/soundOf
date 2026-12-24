"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { MapIcon, EighthNotes, User, Bell, BellDot } from "@/src/components/atoms/Icon/icons";
import { useNotifications } from "@/src/components/providers/NotificationsProvider";
import type { CurrentUser } from "@/src/types/user";
import styles from "./appNav.module.css";

const NAV_ITEMS = [
    { href: "/", label: "Map", Icon: MapIcon },
    { href: "/discover", label: "Hub", Icon: EighthNotes },
    { href: "/notifications", label: "Notifications", Icon: Bell },
    { href: "/profile", label: "Profile", Icon: User },
];

type AppNavProps = {
    user: Pick<CurrentUser, "username" | "avatarUrl">;
    className?: string;
};

export function AppNav({ user, className }: AppNavProps) {
    const pathname = usePathname();
    const { unread } = useNotifications();

    return (
        <nav aria-label="Main" className={clsx(styles.nav, className)}>
            <ul className={styles.list}>
                {NAV_ITEMS.map(({ href, label, Icon }) => {
                    const hasUnread = href === "/notifications" && unread > 0 && pathname !== "/notifications";
                    const ItemIcon = hasUnread ? BellDot : Icon;

                    return (
                        <li key={href}>
                            <Link
                                href={href}
                                className={styles.link}
                                aria-current={pathname === href ? "page" : undefined}
                            >
                                {href === "/profile" && user.avatarUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={user.avatarUrl} alt="" className={styles.avatar} />
                                ) : (
                                    <ItemIcon size={24} className={hasUnread ? styles.unread : undefined} />
                                )}
                                <span>{label}</span>
                                {hasUnread && <span className="sr-only">, {unread} unread</span>}
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}