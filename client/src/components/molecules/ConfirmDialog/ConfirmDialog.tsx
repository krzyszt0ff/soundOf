"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/src/components/atoms/Button/Button";
import styles from "./confirmDialog.module.css";

type ConfirmDialogProps = {
    open: boolean;
    title: string;
    description?: string;
    confirmLabel: string;
    cancelLabel?: string;
    tone?: "default" | "danger";
    pending?: boolean;
    error?: string | null;
    onConfirm: () => void;
    onCancel: () => void;
};

export function ConfirmDialog({
    open,
    title,
    description,
    confirmLabel,
    cancelLabel = "Cancel",
    tone = "danger",
    pending = false,
    error,
    onConfirm,
    onCancel,
}: ConfirmDialogProps) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    const descriptionId = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={ref}
            className={styles.dialog}
            data-tone={tone}
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            onCancel={(e) => {
                if (pending) e.preventDefault();
            }}
            onClose={onCancel}
        >
            <h2 id={titleId} className={styles.title}>{title}</h2>
            {description && <p id={descriptionId} className={styles.description}>{description}</p>}
            {error && <p role="alert" className={styles.error}>{error}</p>}

            <div className={styles.actions}>
                <Button
                    variant={tone === "danger" ? "destructive" : "primary"}
                    onClick={onConfirm}
                    disabled={pending}
                >
                    {confirmLabel}
                </Button>
                <Button variant="secondary" onClick={onCancel} disabled={pending} autoFocus>
                    {cancelLabel}
                </Button>
            </div>
        </dialog>
    );
}