import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { ChevronDown } from "@/src/components/atoms/Icon/icons";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import styles from "./bottomSheet.module.css";

type BottomSheetProps = {
    open: boolean;
    onClose: () => void;
    label: string;
    children: ReactNode;
    className?: string;
};

export function BottomSheet({ open, onClose, label, children, className }: BottomSheetProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);

    // keep the native dialog in sync with the open prop
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        if (open && !dialog.open) dialog.showModal();
        if (!open && dialog.open) dialog.close();
    }, [open]);

    return (
        <dialog
            ref={dialogRef}
            className={clsx(styles.sheet, className)}
            aria-label={label}
            onClose={onClose}
            onClick={(e) => {
                if (e.target === e.currentTarget) e.currentTarget.close();
            }}
        >
            <div className={styles.inner}>
                <IconButton
                    label="Close"
                    icon={<ChevronDown size={24} />}
                    onClick={() => dialogRef.current?.close()}
                    className={styles.close}
                />
                {children}
            </div>
        </dialog>
    );
}