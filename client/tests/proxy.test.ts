// @vitest-environment node
// NextRequest działa po stronie serwera, więc ten plik nie potrzebuje jsdom
import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import proxy from "@/proxy";

function visit(path: string, token?: string) {
    const headers = token ? { cookie: `token=${token}` } : undefined;
    return proxy(new NextRequest(`http://localhost:3000${path}`, { headers })).headers.get("location");
}

describe("proxy", () => {
    it.each([
        ["gość na stronie głównej trafia do logowania", "/", undefined, "http://localhost:3000/auth"],
        ["gość może wejść na /auth/login", "/auth/login", undefined, null],
        ["zalogowany nie ogląda logowania", "/auth/login", "t", "http://localhost:3000/"],
        ["zalogowany wchodzi do aplikacji", "/profile", "t", null],
        ["/authors nie jest publiczne", "/authors", undefined, "http://localhost:3000/auth"],
    ])("%s", (_name, path, token, location) => {
        expect(visit(path, token)).toBe(location);
    });
});
