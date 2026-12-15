import { redirect } from "next/navigation";
import { isPinSort, type PinSort } from "@/src/api/profile";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getProfilePins } from "@/src/api/server/profile";
import { BackLink } from "@/src/components/atoms/BackLink/BackLink";
import { PinSortMenu } from "@/src/components/molecules/PinSortMenu/PinSortMenu";
import { PinFeed } from "@/src/components/organisms/PinFeed/PinFeed";
import styles from "./pins.module.css";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";

const PAGE_SIZE = 20;

export default async function ProfilePinsPage({ searchParams }: PageProps<"/profile/pins">) {
    const { sort: rawSort } = await searchParams;
    const sort: PinSort = typeof rawSort === "string" && isPinSort(rawSort) ? rawSort : "newest";

    const [user, firstPage] = await Promise.all([
        getCurrentUser(),
        getProfilePins("me", { sort, offset: 0, limit: PAGE_SIZE }),
    ]);
    if (!user) redirect("/signout");

    return (
        <PageTransition>
            <div className={styles.page}>
                <header className={styles.header}>
                    <BackLink href="/profile" label="Back to profile" />
                    <h1 className={styles.title}>{user.username}&apos;s pins</h1>
                    <PinSortMenu sort={sort} className={styles.sort} />
                </header>

                <PinFeed
                    key={sort}
                    profileId="me"
                    sort={sort}
                    pageSize={PAGE_SIZE}
                    initialPage={firstPage}
                    emptyText="No pins yet. Drop your first one on the map!"
                />
            </div>
        </PageTransition>
    );
}