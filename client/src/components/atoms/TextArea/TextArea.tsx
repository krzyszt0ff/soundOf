import type { ComponentProps } from "react";
import clsx from "clsx";
import inputStyles from "../Input/input.module.css";
import styles from "./textArea.module.css";

export function TextArea({ className, ...rest }: ComponentProps<"textarea">) {
    return <textarea {...rest} className={clsx(inputStyles.input, styles.textArea, className)} />;
}