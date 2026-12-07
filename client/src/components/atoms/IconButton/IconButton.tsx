import type { ComponentProps, ReactNode } from "react";
import clsx from "clsx";
import styles from "./iconButton.module.css";

type IconButtonProps = Omit<ComponentProps<"button">, "children" | "aria-label"> & {
    label: string;
    icon: ReactNode;
};

export function IconButton({label, icon, className, type = "button", ...props}: IconButtonProps) {
    return (
        <button
            {...props}
            type={type}
            aria-label={label}
            className={clsx(styles.iconButton, className)}>
            {icon}
        </button>
    )
}