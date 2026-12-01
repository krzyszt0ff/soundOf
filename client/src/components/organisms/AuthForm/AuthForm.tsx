import type { ComponentProps, ReactNode } from "react";
import { Panel } from "@/src/components/atoms/Panel/Panel";
import { BackLink } from "../../atoms/BackLink/BackLink";
import styles from "./authForm.module.css";

type AuthFormProps = {
  title: string;
  backHref?: string;
  action: ComponentProps<"form">["action"];
  submit: ReactNode;
  footer?: ReactNode;
  error?: string | null;
  children: ReactNode;
};

export function AuthForm({ title, backHref, action, submit, footer, error, children }: AuthFormProps) {
  return (
    <div className={styles.wrapper}>
      <form action={action} className={styles.form}>
        <Panel padding="lg" className={styles.panel}>
            <div className={styles.header}>
            {backHref && <BackLink href={backHref} label="Back to start" className={styles.back} />}
            <h1 className={styles.title}>{title}</h1>
            </div>
          <div className={styles.fields}>{children}</div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </Panel>
        {submit}
      </form>
      {footer}
    </div>
  );
}