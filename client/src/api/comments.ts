import { env } from "@/src/config/env";
import { storageUrl } from "./urls";

export type PinComment = {
    id: string;
    text: string;
    publishedAt: string;
    author: { username: string; displayName: string | null; avatarUrl: string | null };
    canDelete: boolean;
};

type ServerComment = {
    id: string;
    comment: string;
    publish_date: string;
    user: { display_name: string | null; avatar_key: string | null; user: { username: string } };
    can_delete: boolean;
};

type ApiResult<T> = ({ success: true } & T) | { success: false; error: unknown };

function toComment(c: ServerComment): PinComment {
    return {
        id: c.id,
        text: c.comment,
        publishedAt: c.publish_date,
        author: {
            username: c.user.user.username,
            displayName: c.user.display_name,
            avatarUrl: storageUrl(c.user.avatar_key),
        },
        canDelete: c.can_delete,
    };
}

function commentsUrl(pinId: string) {
    return `${env.NEXT_PUBLIC_SERVER_URL}/api/pins/${encodeURIComponent(pinId)}/comment`;
}

export async function fetchComments(pinId: string, signal?: AbortSignal): Promise<PinComment[]> {
    const res = await fetch(commentsUrl(pinId), { signal, credentials: "include" });
    const json: ApiResult<{ comments: ServerComment[] }> = await res.json();
    if (!json.success) throw new Error("Couldn't load comments");
    return json.comments.map(toComment);
}

export type PostCommentResult =
    | { ok: true; comment: PinComment }
    | { ok: false; error: string };

export async function postComment(pinId: string, text: string): Promise<PostCommentResult> {
    try {
        const res = await fetch(commentsUrl(pinId), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ comment: text }),
        });
        const json: ApiResult<{ comment: ServerComment }> = await res.json();
        if (json.success) return { ok: true, comment: toComment(json.comment) };
        return { ok: false, error: typeof json.error === "string" ? json.error : "Comment can't be empty" };
    } catch {
        return { ok: false, error: "Couldn't reach the server" };
    }
}

export async function deleteComment(pinId: string, commentId: string): Promise<boolean> {
    try {
        const res = await fetch(`${commentsUrl(pinId)}/${encodeURIComponent(commentId)}`, {
            method: "DELETE",
            credentials: "include",
        });
        return res.ok;
    } catch {
        return false;
    }
}