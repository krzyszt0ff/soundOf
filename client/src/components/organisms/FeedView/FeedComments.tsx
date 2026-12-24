import type { FeedPin } from "@/src/api/feed";
import { CommentsPanel } from "@/src/components/organisms/CommentsPanel/CommentsPanel";
import { usePinComments } from "@/src/hooks/usePinComments";

type FeedCommentsProps = {
    pin: FeedPin;
    onCountChange: (delta: number) => void;
    className?: string;
};

export function FeedComments({ pin, onCountChange, className }: FeedCommentsProps) {
    const comments = usePinComments(pin.id, true);

    async function add(text: string) {
        const error = await comments.add(text);
        if (!error) onCountChange(1);
        return error;
    }

    async function remove(commentId: string) {
        const ok = await comments.remove(commentId);
        if (ok) onCountChange(-1);
        return ok;
    }

    return (
        <CommentsPanel
            status={comments.status}
            comments={comments.comments}
            onAdd={add}
            onRemove={remove}
            formPosition="bottom"
            className={className}
        />
    );
}