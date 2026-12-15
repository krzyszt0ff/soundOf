"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./profileTabs.module.css";

type Tab = { href: string; label: string };

type ProfileTabsProps = {
    label: string;
    tabs: Tab[];
};

export function ProfileTabs({ label, tabs }: ProfileTabsProps) {
    const pathname = usePathname();

    return (
        <nav aria-label={label} className={styles.tabs}>
            {tabs.map((tab) => (
                <Link
                    key={tab.href}
                    href={tab.href}
                    replace
                    className={styles.tab}
                    aria-current={pathname === tab.href ? "page" : undefined}
                >
                    {tab.label}
                </Link>
            ))}
        </nav>
    );
}