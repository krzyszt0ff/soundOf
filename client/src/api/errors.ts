export type FieldErrors<K extends string> = Partial<Record<K, string>>;

type FlattenedError = {
    formErrors?: string[];
    fieldErrors?: Record<string, string[] | undefined>;
};

export function parseApiError<K extends string>(
    error: unknown,
    fields: readonly K[],
): { error: string | null; fieldErrors: FieldErrors<K> } {
    if (typeof error === "string") return { error, fieldErrors: {} };

    if (error && typeof error === "object") {
        const flat = error as FlattenedError;
        const fieldErrors: FieldErrors<K> = {};
        for (const key of fields) {
            const message = flat.fieldErrors?.[key]?.[0];
            if (message) fieldErrors[key] = message;
        }
        return { error: flat.formErrors?.[0] ?? null, fieldErrors };
    }

    return { error: "Something went wrong", fieldErrors: {} };
}