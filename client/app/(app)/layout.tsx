import { AppNav } from "@/src/components/organisms/AppNav/AppNav";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/src/api/server/currentUser";
import styles from "./appLayout.module.css";

export const viewport = { viewportFit: "cover" };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect("/signout");
    return (
        <div className={styles.shell}>
            <AppNav 
            className={styles.nav} 
            user={{ username: user.username, avatarUrl: user.avatarUrl }} />
            <main className={styles.main}>{children}</main>
        </div>
    );
}