import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./authSwitch.module.css"
import { TextLink } from "../../atoms/TextLink/TextLink";

type AuthSwitchProps = ComponentProps<typeof Link> & {
    question?: string;
    linkLabel?: string;
};

export function AuthSwitch({question, linkLabel, ...props} : AuthSwitchProps){
    return(
        <div className={styles.grid}>
            <div className={styles.line}></div>
            <div className={styles.main}>
                <p className={styles.question}>{question}</p>
                <TextLink {...props}>{linkLabel}</TextLink>
            </div>
            <div className={styles.line}></div>
        </div>
    )
}