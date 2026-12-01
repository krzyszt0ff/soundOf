import type { ComponentProps } from "react";
import styles from "./panel.module.css";

type PanelPadding = "sm" | "md" | "lg";

type PanelProps = ComponentProps<"div"> & {
    padding?: PanelPadding;
};

export function Panel({ padding = "md", className, children, ...rest }: PanelProps) {
    const classes = [styles.panel, styles[padding], className]
        .filter(Boolean)
        .join(" ");
    
    return (
        <div {...rest} className={classes}>
            {children}
        </div>
    );
}