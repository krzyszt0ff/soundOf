"use client";

import { useId, useRef } from "react";
import type { ReactNode } from "react";
import clsx from "clsx";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Ellipsis } from "@/src/components/atoms/Icon/icons";
import styles from "./menu.module.css";

type BaseItem = {
    label: string;
    icon?: ReactNode;
    tone?: "default" | "danger";
};

export type MenuItem =
    | (BaseItem & { href: string; onSelect?: never })
    | (BaseItem & { onSelect: () => void; href?: never });

type MenuProps = {
    label: string;
    items: MenuItem[];
    icon?: ReactNode;
    className?: string;
};

export function Menu({ label, items, icon = <Ellipsis size={28} />, className }: MenuProps) {
    const id = useId();
    const popoverId = `${id}-menu`;
    const anchorName = `--menu-${id.replace(/[^\w-]/g, "")}`;
    const popoverRef = useRef<HTMLDivElement>(null);

    return (
        <div className={clsx(styles.menu, className)} style={{ "--menu-anchor": anchorName }}>
            <IconButton label={label} icon={icon} popoverTarget={popoverId} className={styles.trigger} />

            <div ref={popoverRef} id={popoverId} popover="auto" className={styles.popover}>
                <ul className={styles.list}>
                    {items.map((item) => {
                        const itemClass = clsx(styles.item, item.tone === "danger" && styles.danger);
                        return (
                            <li key={item.label}>
                                {item.href !== undefined ? (
                                    <a href={item.href} className={itemClass}>
                                        {item.icon}
                                        <span>{item.label}</span>
                                    </a>
                                ) : (
                                    <button
                                        type="button"
                                        className={itemClass}
                                        onClick={() => {
                                            popoverRef.current?.hidePopover();
                                            item.onSelect();
                                        }}
                                    >
                                        {item.icon}
                                        <span>{item.label}</span>
                                    </button>
                                )}
                            </li>
                        );
                    })}
                </ul>
            </div>
        </div>
    );
}