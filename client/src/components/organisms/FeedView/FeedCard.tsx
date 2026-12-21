import { useId } from "react";
import Link from "next/link";
import type { FeedPin } from "@/src/api/feed";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { StatButton } from "@/src/components/atoms/StatButton/StatButton";
import { Ellipsis, MapPin, MessageSquare } from "@/src/components/atoms/Icon/icons";
import { LikeButton } from "@/src/components/molecules/LikeButton/LikeButton";
import { PlayableCover, type CoverPlayback } from "@/src/components/molecules/PlayableCover/PlayableCover";
import { formatDistance } from "@/src/utils/format";
import { profileHref } from "@/src/utils/routes";
import styles from "./feedCard.module.css";

type FeedCardProps = {
    pin: FeedPin;
    position: number;
    setSize: number;
    playback: CoverPlayback;
    eager?: boolean;
    onTogglePlay?: () => void;
    onOpenComments?: () => void;
    onOpenOptions?: () => void;
};

export function FeedCard({
    pin,
    position,
    setSize,
    playback,
    eager = false,
    onTogglePlay,
    onOpenComments,
    onOpenOptions,
}: FeedCardProps) {
    const titleId = useId();

    return (
        <article
            className={styles.card}
            aria-labelledby={titleId}
            aria-posinset={position}
            aria-setsize={setSize}
        >
            <Link href={profileHref(pin.author.username)} className={styles.author}>
                <Avatar src={pin.author.avatarUrl} alt="" className={styles.avatar} />
                <span>
                    <span className={styles.username}>{pin.author.username}</span> shared:
                </span>
            </Link>

            <PlayableCover
                coverUrl={pin.track.coverUrl}
                playback={playback}
                onToggle={onTogglePlay}
                sizes="min(30rem, 100vw)"
                eager={eager}
                className={styles.cover}
            >
                <span className={styles.distance}>
                    <MapPin size={14} aria-hidden="true" />
                    {formatDistance(pin.distanceM)}
                    <span className="sr-only"> away</span>
                </span>
            </PlayableCover>

            {pin.description && (
                <p className={styles.description}>
                    <q>{pin.description}</q>
                </p>
            )}
            
            <hgroup className={styles.titleGroup}>
                <h2 id={titleId} className={styles.title}>{pin.track.title}</h2>
                <p className={styles.artists}>{pin.track.artists.join(", ")}</p>
            </hgroup>

            <div className={styles.stats}>
                <LikeButton
                    layout="stacked"
                    pinId={pin.id}
                    initialLiked={pin.likedByMe}
                    initialCount={pin.likeCount}
                />
                <StatButton
                    layout="stacked"
                    icon={<MessageSquare size={28} />}
                    label="Comments"
                    count={pin.commentCount}
                    onClick={onOpenComments}
                    disabled={!onOpenComments}
                />
                <IconButton
                    label="More options"
                    icon={<Ellipsis size={28} />}
                    onClick={onOpenOptions}
                    disabled={!onOpenOptions}
                    className={styles.more}
                />
            </div>
        </article>
    );
}