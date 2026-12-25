import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import clsx from "clsx";
import styles from "../IconButton/iconButton.module.css";

type IconLinkProps = Omit<ComponentProps<typeof Link>, "children" | "aria-label"> & {
    label: string;
    icon: ReactNode;
};

export function IconLink({ label, icon, className, ...props }: IconLinkProps) {
    return (
        <Link {...props} aria-label={label} className={clsx(styles.iconButton, className)}>
            {icon}
        </Link>
    );
}