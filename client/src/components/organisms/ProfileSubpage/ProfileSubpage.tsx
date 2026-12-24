import clsx from "clsx";
import type { ReactNode } from "react";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";
import styles from "./profileSubpage.module.css";

type ProfileSubpageProps = {
    title: string;
    backHref?: string;
    action?: ReactNode;
    fill?: boolean;
    children: ReactNode;
};

export function ProfileSubpage({ title, backHref, action, fill = false, children }: ProfileSubpageProps) {
    return (
        <div className={clsx(styles.page, fill && styles.fill)}>
            <header className={styles.header}>
                {backHref && <BackLink href={backHref} label="Back to profile" />}
                <h1 className={styles.title}>{title}</h1>
                {action && <div className={styles.action}>{action}</div>}
            </header>
            {children}
        </div>
    );
}