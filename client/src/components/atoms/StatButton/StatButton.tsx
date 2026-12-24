import type { ComponentProps, ReactNode } from "react";
import clsx from "clsx";
import { formatCount } from "@/src/utils/format";
import styles from "./statButton.module.css";

export type StatLayout = "inline" | "stacked";

type StatButtonProps = Omit<ComponentProps<"button">, "children"> & {
    icon: ReactNode;
    label: string;
    count: number;
    active?: boolean;
    layout?: StatLayout;
};

export function StatButton({
    icon,
    label,
    count,
    active = false,
    layout = "inline",
    className,
    type = "button",
    ...props
}: StatButtonProps) {
    return (
        <button
            {...props}
            type={type}
            className={clsx(styles.stat, styles[layout], active && styles.active, className)}
        >
            {icon}
            <span className="sr-only">{label}</span>
            <span>{formatCount(count)}</span>
        </button>
    );
}