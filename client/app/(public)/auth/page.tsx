import { Button } from "@/src/components/atoms/Button/Button";
import { Panel } from "@/src/components/atoms/Panel/Panel";
import { PageTransition } from "@/src/components/atoms/PageTransition/PageTransition";
import styles from "./auth.module.css";

export default function AuthPage() {
  return (
    <PageTransition>
      <Panel padding="lg" className={styles.card}>
        <div className={styles.titleGroup}>
          <h1 className={styles.title}>soundOf</h1>
          <h2 className={styles.subtitle}>discover songs shared around you</h2>
        </div>

        <div className={styles.actions}>
          <Button variant="primary" href={"/auth/login"}>sign in</Button>
          <Button variant="secondary" href={"/auth/register"}>sign up</Button>
        </div>
      </Panel>
    </PageTransition>
  );
}