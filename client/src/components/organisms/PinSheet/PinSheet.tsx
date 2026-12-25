import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { deletePin, type PinDetails } from "@/src/api/pins";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { ChevronDown, ExternalLink, Flag, MessageSquare, Trash2, User } from "@/src/components/atoms/Icon/icons";
import { usePinComments } from "@/src/hooks/usePinComments";
import { usePinDetails } from "@/src/hooks/usePinDetails";
import { formatDate } from "@/src/utils/format";
import { profileHref } from "@/src/utils/routes";
import { CommentsPanel } from "../CommentsPanel/CommentsPanel";
import { LikeButton } from "@/src/components/molecules/LikeButton/LikeButton";
import { StatButton } from "@/src/components/atoms/StatButton/StatButton";
import { useAudioPreview } from "@/src/hooks/useAudioPreview";
import { Button } from "@/src/components/atoms/Button/Button";
import { BottomSheet } from "@/src/components/molecules/BottomSheet/BottomSheet";
import { Menu, type MenuItem } from "@/src/components/molecules/Menu/Menu";
import { PlayableCover } from "@/src/components/molecules/PlayableCover/PlayableCover";
import { ReportForm } from "@/src/components/molecules/ReportForm/ReportForm";
import { streamingLinks } from "@/src/utils/streaming";
import { ConfirmDialog } from "@/src/components/molecules/ConfirmDialog/ConfirmDialog";
import { useDragToClose } from "@/src/hooks/useDragToClose";
import styles from "./pinSheet.module.css";

type PinSheetProps = {
    pinId: string;
    closing: boolean;
    onClose: () => void;
    onExited: () => void;
    onHeightChange?: (height: number) => void;
    onDeleted?: (pinId: string) => void;
};

export function PinSheet({ pinId, closing, onClose, onExited, onHeightChange, onDeleted }: PinSheetProps) {
    const state = usePinDetails(pinId);
    const titleId = useId();
    const closeRef = useRef<HTMLButtonElement>(null);
    const sectionRef = useRef<HTMLElement>(null);
    const drag = useDragToClose(sectionRef, onClose);

    const [report, setReport] = useState({ open: false, key: 0 });
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [isDeleting, startDeleting] = useTransition();

    function handleDelete() {
        setDeleteError(null);
        startDeleting(async () => {
            if (!(await deletePin(pinId))) {
                setDeleteError("Couldn't delete this pin. Try again.");
                return;
            }
            startDeleting(() => {
                setConfirmDelete(false);
                onDeleted?.(pinId);
            });
        });
    }


    useEffect(() => {
        const previous = document.activeElement as HTMLElement | null;
        closeRef.current?.focus({ preventScroll: true });
        return () => previous?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        if (closing) return;
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key !== "Escape" || document.querySelector(":modal, :popover-open")) return;
            onClose();
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [closing, onClose]);

    useEffect(() => {
        const el = sectionRef.current;
        if (!el || !onHeightChange) return;
        const observer = new ResizeObserver(() => onHeightChange(el.offsetHeight));
        observer.observe(el);
        return () => observer.disconnect();
    }, [onHeightChange]);

    const ready = state.status === "ready";

    return (
        <section
            className={styles.sheet}
            data-closing={closing || undefined}
            inert={closing}
            ref={sectionRef}
            onTransitionEnd={(e) => {
                if (closing && e.target === e.currentTarget && e.propertyName === "translate") {
                    onExited();
                }
            }}
            role="dialog"
            aria-modal="false"
            aria-labelledby={ready ? titleId : undefined}
            aria-label={ready ? undefined : "Pin details"}
        >
            <div className={styles.scroller}>
                <div className={styles.topBar} {...drag}>
                    <IconButton
                        ref={closeRef}
                        label="Close details"
                        icon={<ChevronDown size={24} />}
                        onClick={onClose}
                        className={styles.close}
                    />
                    {state.status === "ready" && (
                        <PinMenu
                            pin={state.pin}
                            onReport={() => setReport((r) => ({ open: true, key: r.key + 1 }))}
                            onDelete={() => setConfirmDelete(true)}
                        />
                    )}
                </div>

                {state.status === "loading" && <p className={styles.message}>Loading…</p>}
                {state.status === "notFound" && (
                    <p className={styles.message}>This pin doesn&apos;t exist or isn&apos;t visible to you.</p>
                )}
                {state.status === "error" && <p className={styles.message}>Couldn&apos;t load this pin.</p>}
                {state.status === "ready" && <PinDetailsView pin={state.pin} titleId={titleId} />}
            </div>

            <BottomSheet
                open={report.open}
                onClose={() => setReport((r) => (r.open ? { ...r, open: false } : r))}
                label="Report pin"
            >
                {state.status === "ready" && (
                    <PinReport
                        key={report.key}
                        pinId={state.pin.id}
                        onDone={() => setReport((r) => ({ ...r, open: false }))}
                    />
                )}
            </BottomSheet>
            <ConfirmDialog
                open={confirmDelete}
                title="Delete this pin?"
                description="Its likes and comments will be deleted too. You cannot undo this."
                confirmLabel={isDeleting ? "Deleting…" : "Delete pin"}
                pending={isDeleting}
                error={deleteError}
                onConfirm={handleDelete}
                onCancel={() => {
                    setConfirmDelete(false);
                    setDeleteError(null);
                }}
            />
        </section>
    );
}

type SheetView = "info" | "comments";

function PinDetailsView({ pin, titleId }: { pin: PinDetails; titleId: string }) {
    const [view, setView] = useState<SheetView>("info");
    const comments = usePinComments(pin.id, view === "comments");
    const preview = useAudioPreview(pin.track.deezerId);
    const canPlay = pin.track.deezerId !== null;

    const showComments = view === "comments";
    const commentCount = comments.status === "ready" ? comments.comments.length : pin.commentCount;

    return (
        <div className={styles.content}>
            <div className={styles.main}>
                <PlayableCover
                    coverUrl={pin.track.coverUrl}
                    playback={preview.status}
                    onToggle={canPlay ? preview.toggle : undefined}
                    sizes="(width >= 768px) 20rem, min(16rem, 60vw)"
                    className={styles.coverBox}
                />

                <hgroup className={styles.titleGroup}>
                    <h2 id={titleId} className={styles.title}>{pin.track.title}</h2>
                    <p className={styles.artists}>{pin.track.artists.join(", ")}</p>
                    <p className={styles.album}>{pin.track.album}</p>
                </hgroup>

                <div className={styles.stats}>
                    <LikeButton
                        key={pin.id}
                        pinId={pin.id}
                        initialLiked={pin.likedByMe}
                        initialCount={pin.likeCount}
                    />
                    <StatButton
                        icon={<MessageSquare size={22} />}
                        label="Comments"
                        count={commentCount}
                        active={showComments}
                        aria-pressed={showComments}
                        onClick={() => setView((v) => (v === "comments" ? "info" : "comments"))}
                    />
                </div>
            </div>

            <div className={styles.aside}>
                <div key={view} className={styles.panel}>
                    {showComments ? (
                        <CommentsPanel
                            status={comments.status}
                            comments={comments.comments}
                            onAdd={comments.add}
                            onRemove={comments.remove}
                            className={styles.comment}
                        />
                    ) : (
                        <PinInfo pin={pin} />
                    )}
                </div>
            </div>
        </div>
    );
}

function PinInfo({ pin }: { pin: PinDetails }) {
    return (
        <div className={styles.info}>
            <hr className={styles.divider} />
            <div className={styles.shared}>
                <p>
                    Shared by:{" "}
                    <Link href={profileHref(pin.author.username)} className={styles.author}>
                        @{pin.author.username}
                    </Link>
                </p>
                <time dateTime={pin.publishedAt}>{formatDate(pin.publishedAt)}</time>
            </div>
            {pin.description && (
                <p className={styles.description}>
                    <q>{pin.description}</q>
                </p>
            )}
            <hr className={styles.divider} />
        </div>
    );
}

type PinMenuProps = {
    pin: PinDetails;
    onReport: () => void;
    onDelete: () => void;
};

function PinMenu({ pin, onReport, onDelete }: PinMenuProps) {
    const items: MenuItem[] = [
        { label: "View profile", href: profileHref(pin.author.username), icon: <User size={18} /> },
        ...streamingLinks(pin.track).map((link) => ({
            label: `Listen on ${link.label}`,
            href: link.href,
            external: true,
            icon: <ExternalLink size={18} />,
        })),
        pin.canDelete
            ? { label: "Delete pin", onSelect: onDelete, icon: <Trash2 size={18} />, tone: "danger" }
            : { label: "Report", onSelect: onReport, icon: <Flag size={18} />, tone: "danger" },
    ];

    return <Menu label="Pin options" items={items} className={styles.menu} />;
}

function PinReport({ pinId, onDone }: { pinId: string; onDone: () => void }) {
    const [sent, setSent] = useState(false);

    if (sent) {
        return (
            <div className={styles.reportDone}>
                <p>Thanks for letting us know. This pin won&apos;t show up in your feed anymore.</p>
                <Button size="sm" variant="secondary" onClick={onDone}>
                    done
                </Button>
            </div>
        );
    }

    return <ReportForm pinId={pinId} onCancel={onDone} onReported={() => setSent(true)} />;
}