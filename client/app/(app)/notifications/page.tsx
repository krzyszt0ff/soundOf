import { getNotificationsPage } from "@/src/api/server/notifications";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import { NotificationsView } from "@/src/components/organisms/NotificationsView/NotificationsView";

export default async function NotificationsPage() {
    const page = await getNotificationsPage();
    return <PageTransition>
        <NotificationsView initialPage={page} />
    </PageTransition>;
}