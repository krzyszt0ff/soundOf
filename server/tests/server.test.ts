import type { Server } from "node:http";
import express from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// server.ts startuje od razu przy imporcie. Podmieniamy więc listen, żeby wziął dowolny wolny port,
// a my dostali uchwyt do działającego serwera. Testy sprawdzają prawdziwe połączenie wszystkich części.
vi.mock("../src/lib/prisma.js", () => ({ prisma: { $connect: vi.fn(async () => {}) } }));

let server: Server;

beforeAll(async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const listen = express.application.listen;
    vi.spyOn(express.application, "listen").mockImplementation(function (this: express.Application, ...args: unknown[]) {
        server = listen.call(this, 0, args.at(-1) as () => void);
        return server;
    } as typeof listen);
    await import("../src/server.js");
    await vi.waitFor(() => expect(server?.listening).toBe(true));
});
afterAll(() => {
    server?.close();
    vi.restoreAllMocks();
});

describe("server.ts", () => {
    it("odpowiada na /", async () => {
        expect((await request(server).get("/")).status).toBe(200);
    });

    it("CORS przepuszcza tylko adres klienta, razem z ciasteczkami", async () => {
        const res = await request(server).options("/api/pins").set("Origin", "https://evil.example");
        expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
        expect(res.headers["access-control-allow-credentials"]).toBe("true");
    });

    it.each(["/api/profile/me", "/api/pins/nearby", "/api/feed", "/api/notifications", "/api/music/tracks/recent"])(
        "%s wymaga logowania", async (path) => {
            expect((await request(server).get(path)).status).toBe(401);
        },
    );

    it("limituje zapytania o muzykę do 60 na minutę", async () => {
        const statuses: number[] = [];
        for (let i = 0; i < 61; i++) statuses.push((await request(server).get("/api/music/search/tracks")).status);
        expect(statuses.at(-1)).toBe(429);
        expect(statuses.slice(0, 50)).not.toContain(429);
    });

    // CZERWONY, dopóki błąd istnieje: errorHandler zamienia każdy błąd na 500
    it("zepsuty JSON to błąd klienta (400), a nie serwera (500)", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        const res = await request(server).post("/api/account/login").type("json").send("{zepsuty");
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
    });
});
