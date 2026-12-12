import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import clsx from "clsx";
import { ArrowLeft } from "@/src/components/atoms/Icon/icons";
import styles from "./backLink.module.css";

type BackLinkProps = Omit<ComponentProps<typeof Link>, "children"> & {
  label?: string;
  icon?: ReactNode;
};

export function BackLink({ label = "Back", icon = <ArrowLeft size={24} />, className, ...props }: BackLinkProps) {
  return (
    <Link {...props} aria-label={label} className={clsx(styles.backLink, className)}>
      {icon}
    </Link>
  );
}