"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
    clearNotifications,
    fetchNotifications,
    markNotificationsRead,
    type AppNotification,
    type NotificationPage,
} from "@/src/api/notifications";
import { Button } from "@/src/components/atoms/Button/Button";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { MapPin, MessageSquare, Star, Trash2, UserPlus } from "@/src/components/atoms/Icon/icons";
import { ConfirmDialog } from "@/src/components/molecules/ConfirmDialog/ConfirmDialog";
import { ProfileSubpage } from "@/src/components/organisms/ProfileSubpage/ProfileSubpage";
import { useNotifications, useRealtimeMessages } from "@/src/components/providers/NotificationsProvider";
import { formatRelativeTime } from "@/src/utils/format";
import { pinHref, profileHref } from "@/src/utils/routes";
import styles from "./notificationsView.module.css";

type ListStatus = "idle" | "loading" | "error";

type NotificationDisplay = {
    Icon: LucideIcon;
    title: string;
    subtitle: string | null;
    href: string;
};

function describeNotification(n: AppNotification): NotificationDisplay {
    const who = n.actor.username;
    const pinLink = n.pin ? pinHref(n.pin) : profileHref(who);

    switch (n.type) {
        case "follow":
            return { Icon: UserPlus, title: `${who} started following you`, subtitle: null, href: profileHref(who) };
        case "pin_like":
            return { Icon: Star, title: `${who} liked your pin`, subtitle: n.pin?.trackName ?? null, href: pinLink };
        case "pin_comment":
            return {
                Icon: MessageSquare,
                title: `${who} commented on your pin`,
                subtitle: n.comment && `“${n.comment}”`,
                href: pinLink,
            };
        case "friend_pin":
            return { Icon: MapPin, title: `${who} dropped a new pin`, subtitle: n.pin?.trackName ?? null, href: pinLink };
    }
}

type NotificationsViewProps = {
    initialPage: NotificationPage | null;
};

export function NotificationsView({ initialPage }: NotificationsViewProps) {
    const { setUnread } = useNotifications();
    const [items, setItems] = useState<AppNotification[]>(initialPage?.notifications ?? []);
    const [nextCursor, setNextCursor] = useState<string | null>(initialPage?.nextCursor ?? null);
    const [status, setStatus] = useState<ListStatus>(initialPage ? "idle" : "error");

    const [confirmOpen, setConfirmOpen] = useState(false);
    const [clearing, setClearing] = useState(false);
    const [clearError, setClearError] = useState<string | null>(null);

    const scrollerRef = useRef<HTMLDivElement>(null);
    const sentinelRef = useRef<HTMLDivElement>(null);
    const loadingRef = useRef(false);

    // opening the inbox counts as seeing everything in it
    useEffect(() => {
        void markNotificationsRead().then((ok) => {
            if (ok) setUnread(0);
        });
    }, [setUnread]);

    useRealtimeMessages((message) => {
        if (message.type === "notification:new") {
            const { notification } = message;
            setItems((prev) => (prev.some((n) => n.id === notification.id) ? prev : [notification, ...prev]));
            void markNotificationsRead([notification.id]); // it's on screen right now
        } else if (message.type === "notification:removed") {
            const removed = new Set(message.ids);
            setItems((prev) => prev.filter((n) => !removed.has(n.id)));
        }
    });

    async function load(cursor: string | undefined) {
        if (loadingRef.current) return;
        loadingRef.current = true;
        setStatus("loading");

        try {
            const page = await fetchNotifications(cursor);
            setItems((prev) => {
                const known = new Set(prev.map((n) => n.id));
                return [...prev, ...page.notifications.filter((n) => !known.has(n.id))];
            });
            setNextCursor(page.nextCursor);
            setStatus("idle");
        } catch {
            setStatus("error");
        } finally {
            loadingRef.current = false;
        }
    }

    const onSentinelVisible = useEffectEvent(() => {
        if (nextCursor) void load(nextCursor);
    });

    useEffect(() => {
        if (!nextCursor || status !== "idle") return;
        const sentinel = sentinelRef.current;
        if (!sentinel) return;

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((e) => e.isIntersecting)) onSentinelVisible();
            },
            { root: scrollerRef.current, rootMargin: "400px 0px" },
        );
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [nextCursor, status]);

    async function handleClear() {
        setClearing(true);
        setClearError(null);
        const ok = await clearNotifications();
        setClearing(false);

        if (!ok) {
            setClearError("Couldn't clear notifications. Try again.");
            return;
        }
        setItems([]);
        setNextCursor(null);
        setUnread(0);
        setConfirmOpen(false);
    }

    return (
        <ProfileSubpage
            fill
            title="notifications"
            action={
                <IconButton
                    label="Clear all notifications"
                    icon={<Trash2 size={22} />}
                    onClick={() => setConfirmOpen(true)}
                    disabled={items.length === 0}
                    className={styles.clear}
                />
            }
        >
            <div ref={scrollerRef} className={styles.scroller}>
                {items.length > 0 ? (
                    <ul className={styles.list}>
                        {items.map((n) => (
                            <NotificationItem key={n.id} notification={n} />
                        ))}
                    </ul>
                ) : (
                    status === "idle" && <p className={styles.empty}>Your inbox is empty!</p>
                )}

                <div ref={sentinelRef} aria-hidden="true" />

                <div className={styles.footer} aria-live="polite">
                    {status === "loading" && <p className={styles.message}>Loading…</p>}
                    {status === "error" && (
                        <>
                            <p className={styles.message}>Couldn&apos;t load notifications.</p>
                            <Button size="sm" variant="secondary" onClick={() => void load(nextCursor ?? undefined)}>
                                try again
                            </Button>
                        </>
                    )}
                </div>
            </div>

            <ConfirmDialog
                open={confirmOpen}
                title="Clear all notifications?"
                description="This can't be undone."
                confirmLabel="clear all"
                pending={clearing}
                error={clearError}
                onConfirm={() => void handleClear()}
                onCancel={() => {
                    setConfirmOpen(false);
                    setClearError(null);
                }}
            />
        </ProfileSubpage>
    );
}

function NotificationItem({ notification }: { notification: AppNotification }) {
    const { Icon, title, subtitle, href } = describeNotification(notification);

    return (
        <li>
            <Link href={href} className={styles.item} data-unread={!notification.read || undefined}>
                <Icon size={20} className={styles.icon} aria-hidden="true" />
                <span className={styles.text}>
                    <span className={styles.title}>
                        {!notification.read && <span className="sr-only">New: </span>}
                        {title}
                    </span>
                    {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
                </span>
                <time dateTime={notification.createdAt} className={styles.time} suppressHydrationWarning>
                    {formatRelativeTime(notification.createdAt)}
                </time>
            </Link>
        </li>
    );
}