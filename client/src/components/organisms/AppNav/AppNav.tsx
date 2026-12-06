"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { Map, EighthNotes, User, Bell } from "@/src/components/atoms/Icon/icons";
import styles from "./appNav.module.css";

const NAV_ITEMS = [
    { href: "/", label: "Map", Icon: Map },
    { href: "/discover", label: "Hub", Icon: EighthNotes },
    { href: "/notifications", label: "Notifications", Icon: Bell },
    { href: "/profile", label: "Profile", Icon: User },
];

export function AppNav({ className }: { className?: string }) {
    const pathname = usePathname();

    return (
        <nav aria-label="Main" className={clsx(styles.nav, className)}>
            <ul className={styles.list}>
                {NAV_ITEMS.map(({ href, label, Icon }) => (
                    <li key={href}>
                        <Link
                            href={href}
                            className={styles.link}
                            aria-current={pathname === href ? "page" : undefined}
                        >
                            <Icon size={24} />
                            <span>{label}</span>
                        </Link>
                    </li>
                ))}
            </ul>
        </nav>
    );
}