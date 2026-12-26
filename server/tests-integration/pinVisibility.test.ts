import { beforeEach, describe, expect, it } from "vitest";
import { type TestUser, api, befriend, createPin, createUser, follow } from "./helpers/data.js";

type Role = "owner" | "friend" | "follower" | "followed" | "stranger";
type Visibility = "public" | "friends" | "private";

let users: Record<Role, TestUser>;
let pins: Record<Visibility, string>;

beforeEach(async () => {
    const [owner, friend, follower, followed, stranger] = await Promise.all(
        ["owner", "friend", "follower", "followed", "stranger"].map((name) => createUser(name)),
    );
    users = { owner, friend, follower, followed, stranger };
    await befriend(owner, friend);
    await follow(follower, owner); // obserwuje autora bez wzajemności
    await follow(owner, followed); // autor obserwuje jego bez wzajemności

    pins = {
        public: (await createPin(owner, { visibility: "public" })).id,
        friends: (await createPin(owner, { visibility: "friends" })).id,
        private: (await createPin(owner, { visibility: "private" })).id,
    };
});

// Zamienia listę id z odpowiedzi na nazwy, żeby błąd testu był czytelny
function names(body: { pins: { id: string }[] }) {
    const ids = new Set(body.pins.map((p) => p.id));
    return (Object.keys(pins) as Visibility[]).filter((v) => ids.has(pins[v]));
}

const BOUNDS = "minLat=53&maxLat=54&minLon=23&maxLon=24";

const EXPECTED: [Role, Visibility[]][] = [
    ["owner", ["public", "friends", "private"]],
    ["friend", ["public", "friends"]],
    ["follower", ["public"]],
    ["followed", ["public"]],
    ["stranger", ["public"]],
];

describe.each(EXPECTED)("%s widzi: %j", (role, visible) => {
    // Reguła jest w kodzie dwa razy: visiblePinsWhere (Prisma) i visiblePinsSql (SQL).
    // Ta sama tabela dla obu pilnuje, żeby się nie rozjechały.
    it("GET /pins/:id (Prisma)", async () => {
        for (const [visibility, id] of Object.entries(pins)) {
            const { status } = await api(users[role], "get", `/pins/${id}`);
            expect(status, visibility).toBe(visible.includes(visibility as Visibility) ? 200 : 404);
        }
    });

    it("GET /profile/:id/pins (Prisma)", async () => {
        const { body } = await api(users[role], "get", `/profile/${users.owner.id}/pins`);
        expect(names(body)).toEqual(visible);
    });

    it("GET /pins/in-bounds (SQL)", async () => {
        const { body } = await api(users[role], "get", `/pins/in-bounds?${BOUNDS}`);
        expect(names(body)).toEqual(visible);
    });

    it("GET /feed (SQL, bez własnych pinów)", async () => {
        const { body } = await api(users[role], "get", "/feed?lat=53&lon=23");
        expect(names(body)).toEqual(role === "owner" ? [] : visible);
    });
});

describe("filtr mapy", () => {
    it.each([
        ["mine", "owner", ["public", "friends", "private"]],
        ["mine", "friend", []],
        ["friends", "friend", ["public", "friends"]],
        ["friends", "follower", []],
    ] as const)("scope=%s dla %s", async (scope, role, expected) => {
        const { body } = await api(users[role], "get", `/pins/in-bounds?${BOUNDS}&scope=${scope}`);
        expect(names(body)).toEqual(expected);
    });

    it("pomija piny poza widocznym obszarem", async () => {
        const { body } = await api(users.owner, "get", "/pins/in-bounds?minLat=0&maxLat=1&minLon=0&maxLon=1");
        expect(body.pins).toEqual([]);
    });
});

describe("ukryty pin udaje, że nie istnieje", () => {
    it.each([
        ["post", "/like", undefined],
        ["get", "/comment", undefined],
        ["post", "/comment", { comment: "hej" }],
        ["post", "/report", { reason: "spam" }],
    ] as const)("%s %s zwraca 404", async (method, suffix, body) => {
        const res = await api(users.stranger, method, `/pins/${pins.private}${suffix}`).send(body);
        expect(res.status).toBe(404);
    });
});

it("gość bez ciasteczka dostaje 401", async () => {
    for (const path of [`/pins/${pins.public}`, "/pins/nearby", "/pins/in-bounds", "/feed", "/profile/me", "/notifications"]) {
        expect((await api(null, "get", path)).status, path).toBe(401);
    }
});
