import "server-only";
import { cookies } from "next/headers";
import { env } from "@/src/config/env";

const API_ORIGIN = process.env.API_ORIGIN ?? env.NEXT_PUBLIC_SERVER_URL;

export async function serverFetch(path: string, init: RequestInit = {}): Promise<Response> {
    const token = (await cookies()).get("token")?.value;
    const headers = new Headers(init.headers);
    if (token) headers.set("Cookie", `token=${token}`);

    return fetch(`${API_ORIGIN}${path}`, {
        ...init,
        headers,
        cache: "no-store",
    });
}