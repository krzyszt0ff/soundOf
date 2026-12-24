import { useId, useState, useTransition, type FormEvent } from "react";
import { REPORT_REASONS, reportPin, type ReportReason } from "@/src/api/pins";
import { Button } from "@/src/components/atoms/Button/Button";
import { TextArea } from "@/src/components/atoms/TextArea/TextArea";
import styles from "./reportForm.module.css";

const REASON_LABELS: Record<ReportReason, string> = {
    spam: "Spam or advertising",
    offensive: "Hateful or offensive",
    harassment: "Harassment or bullying",
    explicit: "Sexual or violent content",
    other: "Something else",
};

type ReportFormProps = {
    pinId: string;
    onCancel: () => void;
    onReported: () => void;
};

export function ReportForm({ pinId, onCancel, onReported }: ReportFormProps) {
    const [reason, setReason] = useState<ReportReason | null>(null);
    const [details, setDetails] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const groupName = useId();
    const detailsId = useId();

    function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!reason || isPending) return;

        setError(null);
        startTransition(async () => {
            const ok = await reportPin(pinId, reason, details.trim());
            if (ok) onReported();
            else setError("Couldn't send the report. Try again.");
        });
    }

    return (
        <form className={styles.form} onSubmit={handleSubmit}>
            <fieldset className={styles.reasons}>
                <legend className={styles.legend}>Why are you reporting this pin?</legend>
                {REPORT_REASONS.map((r) => (
                    <label key={r} className={styles.reason}>
                        <input
                            type="radio"
                            name={groupName}
                            value={r}
                            checked={reason === r}
                            onChange={() => setReason(r)}
                        />
                        {REASON_LABELS[r]}
                    </label>
                ))}
            </fieldset>

            <div className={styles.details}>
                <label htmlFor={detailsId} className={styles.label}>Details (optional)</label>
                <TextArea
                    id={detailsId}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    maxLength={500}
                    rows={3}
                />
            </div>

            {error && <p role="alert" className={styles.error}>{error}</p>}

            <div className={styles.actions}>
                <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
                    back
                </Button>
                <Button type="submit" variant="destructive" size="sm" disabled={!reason || isPending}>
                    {isPending ? "sending…" : "report"}
                </Button>
            </div>
        </form>
    );
}