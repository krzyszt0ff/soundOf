import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Cała baza jest "zepsuta": każda metoda każdego modelu rzuca błąd.
// Proxy przechwytuje odczyt dowolnego pola, więc nie trzeba wypisywać wszystkich metod Prismy.
const { failure, prisma } = vi.hoisted(() => {
    const failure = vi.fn(async () => { throw new Error("SECRET connection string"); });
    const model = new Proxy({}, { get: () => failure });
    const prisma = new Proxy({}, { get: (_target, name) => (String(name).startsWith("$") ? failure : model) });
    return { failure, prisma };
});
vi.mock("../src/lib/prisma.js", () => ({ prisma }));

import * as account from "../src/controllers/accountController.js";
import * as feed from "../src/controllers/feedController.js";
import * as music from "../src/controllers/musicController.js";
import * as notifications from "../src/controllers/notificationController.js";
import * as pins from "../src/controllers/pinController.js";
import * as profiles from "../src/controllers/profileController.js";
import { app } from "../tests-integration/helpers/app.js";

type Method = "get" | "post" | "patch" | "delete";
type Case = [Method, string, object?];

const ID = "3f2b8c1e-5d4a-4b6f-9c7e-1a2b3c4d5e6f";
const cookie = `token=${jwt.sign({ id: ID, role: "user" }, process.env.JWT_SECRET!, { expiresIn: "7d" })}`;

const send = ([method, path, body]: Case) =>
    request(app)[method](`/api${path}`).set("Cookie", cookie).send(body);

beforeEach(() => {
    failure.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("awaria bazy: 500 bez zdradzania szczegółów", () => {
    const cases: Case[] = [
        ["post", "/account/register", { username: "jan", email: "jan@test.pl", password: "haslo1234" }],
        ["post", "/account/login", { identifier: "jan", password: "haslo1234" }],
        ["delete", "/account/me", { password: "haslo1234" }],
        ["get", "/profile/me"],
        ["patch", "/profile/me", { bio: "x" }],
        ["get", "/profile/search?q=ola"],
        ["get", "/profile/u/ola"],
        ["get", `/profile/${ID}/followers`],
        ["get", `/profile/${ID}/following`],
        ["get", `/profile/${ID}/pins`],
        ["post", "/profile/11111111-1111-4111-8111-111111111111/follow"],
        ["delete", `/profile/${ID}/follow`],
        ["delete", "/profile/me/avatar"],
        ["post", "/pins", { deezer_track_id: 1, lat: 1, lon: 1 }],
        ["get", `/pins/${ID}`],
        ["delete", `/pins/${ID}`],
        ["get", "/pins/nearby?lat=1&lon=1"],
        ["get", "/pins/in-bounds?minLat=1&maxLat=2&minLon=1&maxLon=2"],
        ["post", `/pins/${ID}/like`],
        ["delete", `/pins/${ID}/like`],
        ["get", `/pins/${ID}/comment`],
        ["post", `/pins/${ID}/comment`, { comment: "x" }],
        ["delete", `/pins/${ID}/comment/${ID}`],
        ["post", `/pins/${ID}/report`, { reason: "spam" }],
        ["get", "/feed?lat=1&lon=1"],
        ["post", "/feed/seen", { pin_ids: [ID] }],
        ["post", "/feed/dismiss", { pin_id: ID }],
        ["get", "/notifications"],
        ["get", "/notifications/unread-count"],
        ["post", "/notifications/read"],
        ["delete", "/notifications"],
        ["delete", `/notifications/${ID}`],
        ["get", "/music/tracks/recent"],
        ["get", "/music/tracks/1/xp"],
    ];

    it.each(cases)("%s %s", async (...testCase) => {
        const res = await send(testCase);
        expect(failure).toHaveBeenCalled(); // bez tego test mógłby przejść z innego powodu
        expect(res.status).toBe(500);
        expect(res.body.success).toBe(false);
        expect(JSON.stringify(res.body)).not.toContain("SECRET");
    });
});

describe("złe dane: 400, zanim cokolwiek trafi do bazy", () => {
    const cases: Case[] = [
        ["post", "/account/register", {}],
        ["post", "/account/login", {}],
        ["delete", "/account/me", {}],
        ["get", "/profile/not-a-uuid"],
        ["patch", "/profile/me", { username: "a b" }],
        ["get", "/profile/u/a-b"],
        ["get", "/profile/x/followers"],
        ["get", "/profile/me/followers?limit=0"],
        ["get", "/profile/x/pins"],
        ["get", "/profile/me/pins?sort=random"],
        ["post", "/profile/x/follow"],
        ["delete", "/profile/x/follow"],
        ["post", "/profile/me/avatar"],
        ["post", "/pins", { lat: 999 }],
        ["get", "/pins/x"],
        ["delete", "/pins/x"],
        ["get", "/pins/nearby"],
        ["get", "/pins/in-bounds?minLat=1"],
        ["post", "/pins/x/like"],
        ["delete", "/pins/x/like"],
        ["get", "/pins/x/comment"],
        ["post", "/pins/x/comment", { comment: "x" }],
        ["post", `/pins/${ID}/comment`, {}],
        ["delete", `/pins/${ID}/comment/x`],
        ["post", "/pins/x/report", { reason: "spam" }],
        ["post", `/pins/${ID}/report`, { reason: "boring" }],
        ["get", "/feed"],
        ["post", "/feed/seen", { pin_ids: [] }],
        ["post", "/feed/dismiss", {}],
        ["get", "/notifications?limit=0"],
        ["post", "/notifications/read", { ids: [] }],
        ["delete", "/notifications/x"],
        ["get", "/music/tracks/x/preview"],
        ["get", "/music/tracks/x/preview/audio"],
        ["get", "/music/tracks/x/xp"],
    ];

    it.each(cases)("%s %s", async (...testCase) => {
        expect((await send(testCase)).status).toBe(400);
        expect(failure).not.toHaveBeenCalled();
    });

    it("POST /feed/seen z tekstem, który nie jest JSON-em", async () => {
        const res = await request(app).post("/api/feed/seen").set("Cookie", cookie).type("text/plain").send("{zepsuty");
        expect(res.status).toBe(400);
    });
});

// Druga linia obrony: gdyby ktoś zapomniał o requireAuth w routerze, kontroler i tak odmówi
describe("kontroler bez zalogowanego użytkownika zwraca 401", () => {
    const { deleteAccount } = account;
    const { getTrackDropXp, getRecentTracks } = music;
    const { pinSelect: _pinSelect, ...pinHandlers } = pins;
    const handlers = Object.entries({
        deleteAccount, getTrackDropXp, getRecentTracks, ...pinHandlers, ...feed, ...notifications, ...profiles,
    });

    it.each(handlers)("%s", async (_name, handler) => {
        const res = { status: vi.fn().mockReturnThis(), json: vi.fn().mockReturnThis() };
        await (handler as unknown as (req: object, res: object) => Promise<unknown>)({ params: {}, query: {}, body: {} }, res);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(failure).not.toHaveBeenCalled();
    });
});
