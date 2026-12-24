"use client";

import { useEffect, useEffectEvent, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { markNotificationsRead, type AppNotification } from "@/src/api/notifications";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { X } from "@/src/components/atoms/Icon/icons";
import { useRealtimeMessages } from "@/src/components/providers/NotificationsProvider";
import { describeNotification } from "@/src/utils/notificationDisplay";
import styles from "./notificationToasts.module.css";

const MAX_TOASTS = 3;
const TOAST_MS = 5000;
const INBOX_PATH = "/notifications";

export function NotificationToasts() {
    const pathname = usePathname();
    const [toasts, setToasts] = useState<AppNotification[]>([]);
    const [lastPath, setLastPath] = useState(pathname);

    if (pathname !== lastPath) {
        setLastPath(pathname);
        if (pathname === INBOX_PATH) setToasts([]);
    }

    function dismiss(id: string) {
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }

    useRealtimeMessages((message) => {
        if (message.type === "notification:new") {
            if (pathname === INBOX_PATH || document.visibilityState !== "visible") return;

            const { notification } = message;
            setToasts((prev) =>
                [notification, ...prev.filter((t) => t.id !== notification.id)].slice(0, MAX_TOASTS),
            );
        } else if (message.type === "notification:removed") {
            const removed = new Set(message.ids);
            setToasts((prev) => prev.filter((t) => !removed.has(t.id)));
        }
    });

    return (
        <section className={styles.region} aria-live="polite" aria-label="New notifications">
            <ol className={styles.list}>
                {toasts.map((notification) => (
                    <Toast key={notification.id} notification={notification} onDismiss={() => dismiss(notification.id)} />
                ))}
            </ol>
        </section>
    );
}

type ToastProps = {
    notification: AppNotification;
    onDismiss: () => void;
};

function Toast({ notification, onDismiss }: ToastProps) {
    const [hovered, setHovered] = useState(false);
    const [focused, setFocused] = useState(false);
    const paused = hovered || focused;

    const { Icon, title, subtitle, href } = describeNotification(notification);
    const dismissLater = useEffectEvent(onDismiss);

    useEffect(() => {
        if (paused) return;
        const timer = setTimeout(dismissLater, TOAST_MS);
        return () => clearTimeout(timer);
    }, [paused]);

    return (
        <li
            className={styles.toast}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            onFocus={() => setFocused(true)}
            onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
            }}
        >
            <Link
                href={href}
                className={styles.link}
                onClick={() => {
                    void markNotificationsRead([notification.id]);
                    onDismiss();
                }}
            >
                <Icon size={20} className={styles.icon} aria-hidden="true" />
                <span className={styles.text}>
                    <span className={styles.title}>{title}</span>
                    {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
                </span>
            </Link>
            <IconButton label="Dismiss notification" icon={<X size={16} />} onClick={onDismiss} className={styles.close} />
        </li>
    );
}