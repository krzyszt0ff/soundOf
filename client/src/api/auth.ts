import { env } from "@/src/config/env";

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