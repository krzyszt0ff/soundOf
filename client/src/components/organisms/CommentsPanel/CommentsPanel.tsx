import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { PinComment } from "@/src/api/comments";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Input } from "@/src/components/atoms/Input/Input";
import { Select } from "@/src/components/atoms/Select/Select";
import { SendHorizontal, Trash2 } from "@/src/components/atoms/Icon/icons";
import type { CommentsStatus } from "@/src/hooks/usePinComments";
import { formatDate } from "@/src/utils/format";
import { profileHref } from "@/src/utils/routes";
import styles from "./commentsPanel.module.css";

const COMMENT_MAX = 500;

const SORT_ORDERS = ["oldest", "newest"] as const;
type SortOrder = (typeof SORT_ORDERS)[number];

const SORT_LABELS: Record<SortOrder, string> = {
    oldest: "oldest first",
    newest: "newest first",
};

function isSortOrder(value: string): value is SortOrder {
    return Object.hasOwn(SORT_LABELS, value);
}

type CommentsPanelProps = {
    status: CommentsStatus;
    comments: PinComment[];
    onAdd: (text: string) => Promise<string | null>;
    onRemove: (commentId: string) => Promise<boolean>;
    formPosition?: "top" | "bottom";
    className?: string;
};

export function CommentsPanel({
    status,
    comments,
    onAdd,
    onRemove,
    formPosition = "top",
    className,
}: CommentsPanelProps) {
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [order, setOrder] = useState<SortOrder>("oldest");
    const [isPending, startTransition] = useTransition();

    const inputId = useId();
    const sortId = useId();
    const listRef = useRef<HTMLUListElement>(null);
    const revealNextRef = useRef(false);

    const lastId = comments.at(-1)?.id;
    const visibleComments = order === "oldest" ? comments : comments.toReversed();

    useEffect(() => {
        if (!revealNextRef.current) return;
        revealNextRef.current = false;

        const list = listRef.current;
        const target = order === "newest" ? list?.firstElementChild : list?.lastElementChild;
        target?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [lastId, order]);

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        const trimmed = text.trim();
        if (!trimmed || isPending) return;

        setError(null);
        revealNextRef.current = true;

        startTransition(async () => {
            const err = await onAdd(trimmed);
            if (err) {
                revealNextRef.current = false;
                setError(err);
            } else {
                setText("");
            }
        });
    }

    const composer = (
        <>
            <form className={styles.commentForm} onSubmit={handleSubmit}>
                <label htmlFor={inputId} className="sr-only">Write a comment</label>
                <Input
                    id={inputId}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="comment"
                    maxLength={COMMENT_MAX}
                    autoComplete="off"
                    enterKeyHint="send"
                />
                <IconButton
                    type="submit"
                    label="Send comment"
                    icon={<SendHorizontal size={20} />}
                    disabled={!text.trim() || isPending}
                />
            </form>
            {error && <p role="alert" className={styles.commentError}>{error}</p>}
        </>
    );

    return (
        <section className={clsx(styles.comments, className)} aria-label="Comments">
            {formPosition === "top" && composer}

            {comments.length > 1 && (
                <div className={styles.commentToolbar}>
                    <label htmlFor={sortId} className={styles.sortLabel}>sort</label>
                    <Select
                        id={sortId}
                        value={order}
                        onChange={(e) => {
                            if (isSortOrder(e.target.value)) setOrder(e.target.value);
                        }}
                    >
                        {SORT_ORDERS.map((o) => (
                            <option key={o} value={o}>{SORT_LABELS[o]}</option>
                        ))}
                    </Select>
                </div>
            )}

            {status === "loading" && comments.length === 0 && (
                <p className={styles.commentsMessage}>Loading comments…</p>
            )}
            {status === "error" && <p className={styles.commentsMessage}>Couldn&apos;t load comments.</p>}
            {status === "ready" && comments.length === 0 && (
                <p className={styles.commentsMessage}>No comments yet. Be the first!</p>
            )}

            {visibleComments.length > 0 && (
                <ul ref={listRef} className={styles.commentList}>
                    {visibleComments.map((comment) => (
                        <CommentItem key={comment.id} comment={comment} onRemove={onRemove} />
                    ))}
                </ul>
            )}

            {formPosition === "bottom" && composer}
        </section>
    );
}

type CommentItemProps = {
    comment: PinComment;
    onRemove: (commentId: string) => Promise<boolean>;
};

function CommentItem({ comment, onRemove }: CommentItemProps) {
    const [isPending, startTransition] = useTransition();

    return (
        <li className={styles.comment} aria-busy={isPending || undefined}>
            <Link
                href={profileHref(comment.author.username)}
                tabIndex={-1}
                aria-hidden="true"
                className={styles.commentAvatarLink}
            >
                <Avatar src={comment.author.avatarUrl} alt="" className={styles.commentAvatar} />
            </Link>
            <div className={styles.commentBody}>
                <p className={styles.commentMeta}>
                    <Link href={profileHref(comment.author.username)} className={styles.author}>
                        {comment.author.username}
                    </Link>
                    <time dateTime={comment.publishedAt}>{formatDate(comment.publishedAt)}</time>
                </p>
                <p className={styles.commentText}>{comment.text}</p>
            </div>
            {comment.canDelete && (
                <IconButton
                    label="Delete comment"
                    icon={<Trash2 size={16} />}
                    disabled={isPending}
                    onClick={() => startTransition(async () => { await onRemove(comment.id); })}
                    className={styles.commentDelete}
                />
            )}
        </li>
    );
}