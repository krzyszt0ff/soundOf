"use client";

import {
    createContext,
    use,
    useCallback,
    useEffect,
    useEffectEvent,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from "react";
import { fetchUnreadCount } from "@/src/api/notifications";
import { parseRealtimeMessage, realtimeUrl, type RealtimeMessage } from "@/src/api/realtime";

type Listener = (message: RealtimeMessage) => void;

type NotificationsContextValue = {
    unread: number;
    setUnread: (count: number) => void;
    subscribe: (listener: Listener) => () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const MAX_RETRY_MS = 30_000;

type NotificationsProviderProps = {
    initialUnread: number;
    children: ReactNode;
};

export function NotificationsProvider({ initialUnread, children }: NotificationsProviderProps) {
    const [unread, setUnread] = useState(initialUnread);
    const listenersRef = useRef(new Set<Listener>());

    const handleMessage = useEffectEvent((message: RealtimeMessage) => {
        if ("unread" in message) setUnread(message.unread);
        for (const listener of listenersRef.current) listener(message);
    });

    useEffect(() => {
        let socket: WebSocket | null = null;
        let retryTimer: ReturnType<typeof setTimeout> | undefined;
        let attempt = 0;
        let stopped = false;

        function connect() {
            socket = new WebSocket(realtimeUrl());

            socket.onopen = () => {
                attempt = 0;
                void fetchUnreadCount().then((count) => {
                    if (count !== null) handleMessage({ type: "notification:sync", unread: count });
                });
            };

            socket.onmessage = (event) => {
                const message = parseRealtimeMessage(event.data);
                if (message) handleMessage(message);
            };

            socket.onclose = () => {
                socket = null;
                if (!stopped) scheduleReconnect();
            };
        }

        function scheduleReconnect() {
            const base = Math.min(MAX_RETRY_MS, 1000 * 2 ** attempt);
            attempt += 1;
            retryTimer = setTimeout(connect, base / 2 + Math.random() * (base / 2));
        }

        function reconnectNow() {
            if (stopped || socket) return;
            clearTimeout(retryTimer);
            attempt = 0;
            connect();
        }

        function handleVisibility() {
            if (document.visibilityState === "visible") reconnectNow();
        }

        connect();
        window.addEventListener("online", reconnectNow);
        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            window.removeEventListener("online", reconnectNow);
            document.removeEventListener("visibilitychange", handleVisibility);
            socket?.close();
        };
    }, []);

    const subscribe = useCallback((listener: Listener) => {
        const listeners = listenersRef.current;
        listeners.add(listener);
        return () => {
            listeners.delete(listener);
        };
    }, []);

    const value = useMemo(() => ({ unread, setUnread, subscribe }), [unread, subscribe]);

    return <NotificationsContext value={value}>{children}</NotificationsContext>;
}

export function useNotifications(): NotificationsContextValue {
    const context = use(NotificationsContext);
    if (!context) throw new Error("useNotifications must be used inside <NotificationsProvider>");
    return context;
}

export function useRealtimeMessages(onMessage: Listener) {
    const { subscribe } = useNotifications();
    const handle = useEffectEvent((message: RealtimeMessage) => onMessage(message));

    useEffect(() => subscribe(handle), [subscribe]);
}