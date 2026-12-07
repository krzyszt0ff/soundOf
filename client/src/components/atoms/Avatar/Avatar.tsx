import clsx from "clsx";
import { User } from "@/src/components/atoms/Icon/icons";
import styles from "./avatar.module.css";

type AvatarProps = {
    src: string | null;
    alt: string;
    className?: string;
};

export function Avatar({ src, alt, className }: AvatarProps) {
    return (
        <span className={clsx(styles.avatar, className)}>
            {src ? (
                // eslint-disable-next-line @next/next/no-img-element -- avatary są już przeskalowane przez sharp
                <img src={src} alt={alt} className={styles.image} />
            ) : (
                <User className={styles.placeholder} aria-label={alt} />
            )}
        </span>
    );
}