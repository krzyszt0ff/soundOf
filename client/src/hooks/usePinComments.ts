import { useEffect, useState } from "react";
import { deleteComment, fetchComments, postComment, type PinComment } from "@/src/api/comments";

export type CommentsStatus = "idle" | "loading" | "ready" | "error";

type Loaded = {
    pinId: string;
    status: "ready" | "error";
    comments: PinComment[];
};

export function usePinComments(pinId: string, enabled: boolean) {
    const [loaded, setLoaded] = useState<Loaded | null>(null);

    useEffect(() => {
        if (!enabled) return;

        const controller = new AbortController();
        fetchComments(pinId, controller.signal)
            .then((comments) => setLoaded({ pinId, status: "ready", comments }))
            .catch(() => {
                if (!controller.signal.aborted) setLoaded({ pinId, status: "error", comments: [] });
            });

        return () => controller.abort();
    }, [pinId, enabled]);

    const current = loaded?.pinId === pinId ? loaded : null;
    const status: CommentsStatus = current ? current.status : enabled ? "loading" : "idle";

    async function add(text: string): Promise<string | null> {
        const result = await postComment(pinId, text);
        if (!result.ok) return result.error;

        setLoaded((prev) => ({
            pinId,
            status: "ready",
            comments: [...(prev?.pinId === pinId ? prev.comments : []), result.comment],
        }));
        return null;
    }

    async function remove(commentId: string): Promise<boolean> {
        const ok = await deleteComment(pinId, commentId);
        if (ok) {
            setLoaded((prev) => prev && { ...prev, comments: prev.comments.filter((c) => c.id !== commentId) });
        }
        return ok;
    }

    return { status, comments: current?.comments ?? [], add, remove };
}