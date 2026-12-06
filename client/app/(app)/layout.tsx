import { AppNav } from "@/src/components/organisms/AppNav/AppNav";
import styles from "./appLayout.module.css";
export const viewport = { viewportFit: "cover" };

export default function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className={styles.shell}>
            <AppNav className={styles.nav} />
            <main className={styles.main}>{children}</main>
        </div>
    );
}