"use client";

import { useState } from "react";
import { Button } from "@/src/components/atoms/Button/Button";
import { Check, Share } from "@/src/components/atoms/Icon/icons";
import { copyText } from "@/src/utils/clipboard";

type ShareButtonProps = {
    path: string;
    label?: string;
    className?: string;
};

export function ShareButton({ path, label = "Copy link", className }: ShareButtonProps) {
    const [copied, setCopied] = useState(false);

    async function handleClick() {
        const url = new URL(path, window.location.origin).toString();
        if (!(await copyText(url))) return;

        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    return (
        <>
            <Button size="sm" aria-label={label} onClick={handleClick} className={className}>
                {copied ? <Check size={18} /> : <Share size={18} />}
            </Button>
            <span className="sr-only" aria-live="polite">
                {copied ? "Link copied" : ""}
            </span>
        </>
    );
}