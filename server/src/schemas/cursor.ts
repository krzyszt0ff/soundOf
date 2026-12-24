import * as z from "zod";

export function encodeCursor(value: unknown): string {
    return Buffer.from(JSON.stringify(value)).toString("base64url");
}

// turns an opaque base64url string into data validated by the given schema
export function cursorParam<T extends z.ZodType>(schema: T) {
    return z.string().max(500).transform((value, ctx): z.output<T> => {
        try {
            const json: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
            const parsed = schema.safeParse(json);
            if (parsed.success) return parsed.data;
        } catch {
            // invalid base64 or JSON, reported below
        }
        ctx.issues.push({ code: "custom", message: "Invalid cursor", input: value });
        return z.NEVER;
    });
}