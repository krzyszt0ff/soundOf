import { getNotificationsPage } from "@/src/api/server/notifications";
import { NotificationsView } from "@/src/components/organisms/NotificationsView/NotificationsView";

export default async function NotificationsPage() {
    const page = await getNotificationsPage();
    return <NotificationsView initialPage={page} />;
}