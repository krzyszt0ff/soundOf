import { env } from "@/src/config/env";
import { parseApiError } from "./errors";

export type LoginCredentials = {
    identifier: string;
    password: string;
};

export type LoginResult = 
| { ok: true }
| { ok: false; error: string };

export async function login(credentials: LoginCredentials): Promise<LoginResult> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/account/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(credentials)
        });

        if (res.ok) return { ok: true };

        const data = await res.json().catch(() => null);
        return { ok: false, error: data?.error ?? "Something went wrong" };
    } catch {
        return { ok: false, error: "Network error - try again" }
    }
}

export type RegisterData = {
    username: string;
    email: string;
    password: string;
};

export type RegisterFieldErrors = Partial<Record<keyof RegisterData, string>>;

export type RegisterResult =
    | { ok: true }
    | { ok: false; error: string | null; fieldErrors: RegisterFieldErrors };

type FlattenedError = {
    formErrors?: string[];
    fieldErrors?: Partial<Record<keyof RegisterData, string[]>>;
};

export async function register(data: RegisterData): Promise<RegisterResult> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/account/register`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(data),
        });

        if (res.ok) return { ok: true };

        const body = await res.json().catch(() => null);
        return { ok: false, ...parseServerError(body?.error) };
    } catch {
        return { ok: false, error: "Network error - try again", fieldErrors: {} };
    }
}

function parseServerError(error: unknown): { error: string | null; fieldErrors: RegisterFieldErrors } {
    if (typeof error === "string") {
        return { error, fieldErrors: {} };
    }

    if (error && typeof error === "object") {
        const { formErrors, fieldErrors } = error as FlattenedError;
        return {
            error: formErrors?.[0] ?? null,
            fieldErrors: {
                username: fieldErrors?.username?.[0],
                email: fieldErrors?.email?.[0],
                password: fieldErrors?.password?.[0],
            },
        };
    }

    return { error: "Something went wrong", fieldErrors: {} };
}

export type DeleteAccountResult =
    | { ok: true }
    | { ok: false; error: string | null; passwordError?: string };

export async function deleteAccount(password: string): Promise<DeleteAccountResult> {
    try {
        const res = await fetch(`${env.NEXT_PUBLIC_SERVER_URL}/api/account/me`, {
            method: "DELETE",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ password }),
        });
        if (res.ok) return { ok: true };

        const json: { error?: unknown } | null = await res.json().catch(() => null);
        const { error, fieldErrors } = parseApiError(json?.error, ["password"]);

        return fieldErrors.password
            ? { ok: false, error: null, passwordError: fieldErrors.password }
            : { ok: false, error: error ?? "Couldn't delete your account. Try again." };
    } catch {
        return { ok: false, error: "Couldn't reach the server. Check your connection." };
    }
}