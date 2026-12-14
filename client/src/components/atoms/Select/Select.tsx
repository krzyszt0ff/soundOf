import type { ComponentProps } from "react";
import clsx from "clsx";
import { ChevronDown } from "@/src/components/atoms/Icon/icons";
import styles from "./select.module.css";

export function Select({ className, children, ...rest }: ComponentProps<"select">) {
    return (
        <span className={clsx(styles.wrapper, className)}>
            <select {...rest} className={styles.select}>
                {children}
            </select>
            <ChevronDown size={16} className={styles.icon} />
        </span>
    );
}