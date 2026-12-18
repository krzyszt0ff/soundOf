"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Pencil } from "@/src/components/atoms/Icon/icons";
import { ACCEPTED_IMAGE_TYPES, validateImage } from "@/src/utils/imageFile";
import styles from "./avatarEditor.module.css";

export type AvatarChange =
    | { kind: "keep" }
    | { kind: "replace"; file: File }
    | { kind: "remove" };

type AvatarEditorProps = {
    currentUrl: string | null;
    change: AvatarChange;
    onChange: (change: AvatarChange) => void;
};

export function AvatarEditor({ currentUrl, change, onChange }: AvatarEditorProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    const errorId = useId();
    const [error, setError] = useState<string | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        if (!previewUrl) return;
        return () => URL.revokeObjectURL(previewUrl);
    }, [previewUrl]);

    function handleFile(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;

        const problem = validateImage(file);
        if (problem) {
            setError(problem);
            return;
        }

        setError(null);
        setPreviewUrl(URL.createObjectURL(file));
        onChange({ kind: "replace", file });
    }

    function reset(next: AvatarChange) {
        setError(null);
        setPreviewUrl(null);
        onChange(next);
    }

    const shownUrl =
        change.kind === "replace" ? previewUrl :
        change.kind === "remove" ? null :
        currentUrl;

    return (
        <div className={styles.editor}>
            <div className={styles.frame}>
                <Avatar src={shownUrl} alt="Profile picture" className={styles.avatar} />
                <IconButton
                    label={shownUrl ? "Change profile picture" : "Add profile picture"}
                    icon={<Pencil size={16} />}
                    onClick={() => inputRef.current?.click()}
                    aria-describedby={error ? errorId : undefined}
                    className={styles.badge}
                />
            </div>

            <div className={styles.actions}>
                {shownUrl && (
                    <button type="button" className={styles.link} onClick={() => reset({ kind: "remove" })}>
                        remove photo
                    </button>
                )}
                {change.kind !== "keep" && (
                    <button type="button" className={styles.link} onClick={() => reset({ kind: "keep" })}>
                        undo
                    </button>
                )}
            </div>

            <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                onChange={handleFile}
                hidden
            />
            {error && <p id={errorId} role="alert" className={styles.error}>{error}</p>}
        </div>
    );
}