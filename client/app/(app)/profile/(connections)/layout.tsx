import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";
import styles from "./connections.module.css";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";

export default async function ConnectionsLayout({ children }: { children: ReactNode }) {
    const user = await getCurrentUser();
    if (!user) redirect("/signout");

    return (
        <PageTransition>
            <div className={styles.page}>
                <header className={styles.header}>
                    <BackLink href="/profile" label="Back to profile" />
                    <h1 className={styles.title}>{user.username}</h1>
                </header>
                {children}
            </div>
        </PageTransition>
    );
}