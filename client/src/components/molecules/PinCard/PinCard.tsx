import Link from "next/link";
import type { PinSummary } from "@/src/api/pins";
import { ChevronRight, EighthNotes, MessageSquare, Star } from "@/src/components/atoms/Icon/icons";
import { resizeCover } from "@/src/utils/cover";
import { formatCount, formatDate } from "@/src/utils/format";
import { pinHref } from "@/src/utils/routes";
import styles from "./pinCard.module.css";

export function PinCard({ pin }: { pin: PinSummary }) {
    const cover = resizeCover(pin.coverUrl, 128);

    return (
        <Link href={pinHref(pin)} className={styles.card}>
            {cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={cover} alt="" width={64} height={64} loading="lazy" className={styles.cover} />
            ) : (
                <span className={styles.cover}>
                    <EighthNotes size={28} />
                </span>
            )}

            <span className={styles.body}>
                <span className={styles.title}>{pin.trackTitle}</span>
                <span className={styles.artists}>{pin.artists.join(", ")}</span>
                <span className={styles.meta}>
                    <time dateTime={pin.publishedAt}>{formatDate(pin.publishedAt)}</time>
                    <span className={styles.counts}>
                        <span>
                            <Star size={14} /> {formatCount(pin.likeCount)}
                            <span className="sr-only"> likes</span>
                        </span>
                        <span>
                            <MessageSquare size={14} /> {formatCount(pin.commentCount)}
                            <span className="sr-only"> comments</span>
                        </span>
                    </span>
                </span>
            </span>

            <ChevronRight size={20} className={styles.chevron} />
        </Link>
    );
}