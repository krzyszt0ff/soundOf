"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { markNotificationsRead, type AppNotification } from "@/src/api/notifications";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { X } from "@/src/components/atoms/Icon/icons";
import { useRealtimeMessages } from "@/src/components/providers/NotificationsProvider";
import { describeNotification } from "@/src/utils/notificationDisplay";
import type { XpReason } from "@/src/api/realtime";
import styles from "./notificationToasts.module.css";

const MAX_TOASTS = 3;
const TOAST_MS = 5000;
const INBOX_PATH = "/notifications";
const MAX_XP_TOASTS = 2;

type XpToastData = {
    id: number;
    amount: number;
    reason: XpReason;
    levelUp: number | null; // the new level, if this award crossed one
};

const XP_REASON_TEXT: Record<XpReason, string> = {
    pin_drop: "for dropping a pin",
    pin_like: "someone liked your pin",
};

export function NotificationToasts() {
    const pathname = usePathname();
    const [toasts, setToasts] = useState<AppNotification[]>([]);
    const [lastPath, setLastPath] = useState(pathname);
    const [xpToasts, setXpToasts] = useState<XpToastData[]>([]);
    const nextXpId = useRef(0);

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
        } else if (message.type === "xp:gained") {
            if (document.visibilityState !== "visible") return;

            const toast: XpToastData = {
                id: nextXpId.current++,
                amount: message.amount,
                reason: message.reason,
                levelUp: message.leveledUp ? message.level.level : null,
            };
            setXpToasts((prev) => [...prev, toast].slice(-MAX_XP_TOASTS));
        }
    });

    return (
        <section className={styles.region} aria-live="polite" aria-label="New notifications">
            <ol className={styles.list}>
                {xpToasts.map((toast) => (
                    <XpToast
                        key={`xp-${toast.id}`}
                        toast={toast}
                        onDone={() => setXpToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                    />
                ))}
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

type XpToastProps = {
    toast: XpToastData;
    onDone: () => void;
};

function XpToast({ toast, onDone }: XpToastProps) {
    return (
        <li
            className={styles.xp}
            data-level-up={toast.levelUp !== null || undefined}
            onAnimationEnd={(e) => {
                if (e.target === e.currentTarget) onDone();
            }}
        >
            <span className={styles.xpAmount}>+{toast.amount} XP</span>
            <span className={styles.xpReason}>
                {toast.levelUp !== null ? `level ${toast.levelUp} reached!` : XP_REASON_TEXT[toast.reason]}
            </span>
        </li>
    );
}