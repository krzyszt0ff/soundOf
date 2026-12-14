import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import type { PinComment } from "@/src/api/comments";
import { Avatar } from "@/src/components/atoms/Avatar/Avatar";
import { IconButton } from "@/src/components/atoms/IconButton/IconButton";
import { Input } from "@/src/components/atoms/Input/Input";
import { SendHorizontal, Trash2 } from "@/src/components/atoms/Icon/icons";
import type { CommentsStatus } from "@/src/hooks/usePinComments";
import { formatDate } from "@/src/utils/format";
import { profileHref } from "@/src/utils/routes";
import styles from "./pinSheet.module.css";

const COMMENT_MAX = 500;

type CommentsPanelProps = {
    status: CommentsStatus;
    comments: PinComment[];
    onAdd: (text: string) => Promise<string | null>;
    onRemove: (commentId: string) => Promise<boolean>;
};

export function CommentsPanel({ status, comments, onAdd, onRemove }: CommentsPanelProps) {
    const [text, setText] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const inputId = useId();
    const listRef = useRef<HTMLUListElement>(null);
    const revealNextRef = useRef(false);

    const lastId = comments.at(-1)?.id;

    useEffect(() => {
        if (!revealNextRef.current) return;
        revealNextRef.current = false;
        listRef.current?.lastElementChild?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }, [lastId]);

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

    return (
        <section className={styles.comments} aria-label="Comments">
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

            {status === "loading" && comments.length === 0 && (
                <p className={styles.commentsMessage}>Loading comments…</p>
            )}
            {status === "error" && <p className={styles.commentsMessage}>Couldn&apos;t load comments.</p>}
            {status === "ready" && comments.length === 0 && (
                <p className={styles.commentsMessage}>No comments yet. Be the first!</p>
            )}

            {comments.length > 0 && (
                <ul ref={listRef} className={styles.commentList}>
                    {comments.map((comment) => (
                        <CommentItem key={comment.id} comment={comment} onRemove={onRemove} />
                    ))}
                </ul>
            )}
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