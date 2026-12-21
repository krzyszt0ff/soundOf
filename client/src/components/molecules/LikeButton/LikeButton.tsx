import { useOptimistic, useState, useTransition } from "react";
import clsx from "clsx";
import { setPinLiked } from "@/src/api/pins";
import { Star } from "@/src/components/atoms/Icon/icons";
import { StatButton, type StatLayout } from "@/src/components/atoms/StatButton/StatButton";
import styles from "./likeButton.module.css";

type LikeState = { liked: boolean; count: number };

type LikeButtonProps = {
    pinId: string;
    initialLiked: boolean;
    initialCount: number;
    layout?: StatLayout;
};

export function LikeButton({ pinId, initialLiked, initialCount, layout = "inline" }: LikeButtonProps) {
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
        <StatButton
            layout={layout}
            label="Like"
            count={shown.count}
            active={shown.liked}
            aria-pressed={shown.liked}
            onClick={handleClick}
            icon={
                <span
                    key={pulseKey}
                    className={clsx(styles.icon, shown.liked && styles.filled, pulseKey > 0 && styles.pulse)}
                >
                    <Star size={layout === "stacked" ? 28 : 22} />
                </span>
            }
        />
    );
}