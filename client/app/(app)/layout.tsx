import { AppNav } from "@/src/components/organisms/AppNav/AppNav";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getUnreadCount } from "@/src/api/server/notifications";
import { NotificationsProvider } from "@/src/components/providers/NotificationsProvider";
import { NotificationToasts } from "@/src/components/organisms/NotificationToasts/NotificationToasts";
import { OverscrollLock } from "@/src/components/providers/OverscrollLock";
import styles from "./appLayout.module.css";

export const viewport = { viewportFit: "cover" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
    const [user, unread] = await Promise.all([getCurrentUser(), getUnreadCount()]);
    if (!user) redirect("/signout");

    return (
        <NotificationsProvider initialUnread={unread}>
            <div className={styles.shell} data-app-shell>
                <AppNav className={styles.nav} user={{ username: user.username, avatarUrl: user.avatarUrl }} />
                <main className={styles.main}>{children}</main>
            </div>
            <NotificationToasts />
            <OverscrollLock />
        </NotificationsProvider>
    );
}