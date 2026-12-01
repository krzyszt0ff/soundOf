import type { ComponentProps } from "react";
import clsx from "clsx";
import styles from "./input.module.css";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input {...rest} className={clsx(styles.input, className)} />;
}