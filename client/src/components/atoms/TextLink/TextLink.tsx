import Link from "next/link";
import type { ComponentProps } from "react";
import clsx from "clsx";
import styles from "./textlink.module.css";

type TextLinkProps = ComponentProps<typeof Link> & {
    size?: "sm" | "md" | "lg";
};

export function TextLink({ size = "md", className, ...props }: TextLinkProps) {
    return (
        <Link {...props} className={clsx(styles.link, styles[size], className)} />
    );
}