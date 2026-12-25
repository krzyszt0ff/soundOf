"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setFollowing, type FollowRelation } from "@/src/api/profile";
import { Button } from "@/src/components/atoms/Button/Button";
import { useRouter } from "next/navigation";
import { useFollowRelation } from "@/src/components/providers/FollowRelationsProvider";
import styles from "./followButton.module.css";

type FollowState = "follow" | "following" | "friends";

function stateOf(r: FollowRelation): FollowState {
    if (!r.followedByMe) return "follow";
    return r.followsMe ? "friends" : "following";
}

type FollowButtonProps = {
    profileId: string;
    username: string;
    initial: FollowRelation;
    size?: "sm" | "md";
    refreshAfterChange?: boolean;
};

export function FollowButton({ profileId, username, initial, size = "sm", refreshAfterChange = false }: FollowButtonProps) {
    const router = useRouter();
    const [saved, setSaved] = useFollowRelation(profileId, initial);
    const [shown, setShown] = useOptimistic(saved);
    const [isPending, startTransition] = useTransition();
    const state = stateOf(shown);

    function handleClick() {
        if (isPending) return;
        const next: FollowRelation = { ...shown, followedByMe: !shown.followedByMe };

        startTransition(async () => {
            setShown(next);
            const ok = await setFollowing(profileId, next.followedByMe);
            if (ok) {
                startTransition(() => {
                    setSaved(next);
                    if (refreshAfterChange) router.refresh();
                });
            }
        });
    }

    return (
        <Button
            size={size}
            variant={state === "follow" ? "primary" : "secondary"}
            className={styles.button}
            data-state={state}
            aria-label={shown.followedByMe ? `Unfollow ${username}` : `Follow ${username}`}
            onClick={handleClick}
        >
            <span className={styles.stateLabel}>{state}</span>
            {state !== "follow" && <span className={styles.hoverLabel}>unfollow</span>}
        </Button>
    );
}