import { useOptimistic, useState, useTransition } from "react";
import clsx from "clsx";
import { setPinLiked } from "@/src/api/pins";
import { Star } from "@/src/components/atoms/Icon/icons";
import styles from "./pinSheet.module.css";

type LikeState = { liked: boolean; count: number };

type LikeButtonProps = {
    pinId: string;
    initialLiked: boolean;
    initialCount: number;
};

export function LikeButton({ pinId, initialLiked, initialCount }: LikeButtonProps) {
    const [saved, setSaved] = useState<LikeState>({ liked: initialLiked, count: initialCount });
    const [shown, setShown] = useOptimistic(saved);
    const [isPending, startTransition] = useTransition();
    const [pulseKey, setPulseKey] = useState(0);

    function handleClick() {
        if (isPending) return;

        const next: LikeState = {
            liked: !shown.liked,
            count: shown.count + (shown.liked ? -1 : 1),
        };

        if (next.liked) setPulseKey((k) => k + 1);

        startTransition(async () => {
            setShown(next);
            const ok = await setPinLiked(pinId, next.liked);
            if (ok) startTransition(() => setSaved(next));
        });
    }

    return (
        <button
            type="button"
            className={clsx(styles.stat, shown.liked && styles.statActive)}
            aria-pressed={shown.liked}
            onClick={handleClick}
        >
            <span key={pulseKey} className={clsx(styles.likeIcon, pulseKey > 0 && styles.pulse)}>
                <Star size={22} />
            </span>
            <span className="sr-only">Like</span>
            <span>{shown.count}</span>
        </button>
    );
}