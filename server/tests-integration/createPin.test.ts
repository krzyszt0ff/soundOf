import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, BIALYSTOK, api, befriend, createUser, follow } from "./helpers/data.js";

// Baza jest prawdziwa, a zewnętrzne API udajemy: testy nie mogą zależeć od tego, czy Deezer działa.
const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

const main = { id: 10, name: "Main" };
const guest = { id: 11, name: "Guest" };

async function fakeDeezer(input: URL | string) {
    const [, kind, id] = new URL(input).pathname.split("/");
    switch (kind) {
        case "track":
            return json({
                id: Number(id), title: `Track ${id}`, duration: 200, track_position: Number(id),
                artist: main, contributors: [main, guest], album: { id: 100 },
            });
        case "album":
            return json({ id: 100, title: "Album", release_date: "2020-01-01", artist: main });
        case "artist":
            return json({ ...main, nb_fan: 0 }); // zero fanów = maksymalna niszowość = 50 XP
        default:
            throw new Error(`Nieoczekiwane zapytanie: ${input}`);
    }
}

let author: TestUser;

beforeEach(async () => {
    fetchMock.mockReset().mockImplementation(fakeDeezer);
    vi.stubGlobal("fetch", fetchMock);
    author = await createUser("author");
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const drop = (trackId: number, extra: object = {}) =>
    api(author, "post", "/pins").send({ deezer_track_id: trackId, ...BIALYSTOK, ...extra });

describe("POST /pins", () => {
    it("importuje utwór z artystami i przyznaje XP", async () => {
        const res = await drop(1);

        expect(res.status).toBe(201);
        expect(res.body.xp_gained).toBe(50);
        expect(res.body.pin.track.name).toBe("Track 1");
        expect(res.body.pin.track.artists.map((a: { artist: { name: string } }) => a.artist.name))
            .toEqual(["Main", "Guest"]);
    });

    it("ten sam utwór drugi raz: bez duplikatu w bazie i bez XP", async () => {
        await drop(1);
        const second = await drop(1);

        expect(second.status).toBe(201);
        expect(second.body.xp_gained).toBe(0);
        expect(await prisma.track.count()).toBe(1);
        expect(await prisma.pin.count()).toBe(2);
    });

    it("szósty pin dnia nie daje XP", async () => {
        const xp: number[] = [];
        for (let track = 1; track <= 6; track++) xp.push((await drop(track)).body.xp_gained);
        expect(xp).toEqual([50, 50, 50, 50, 50, 0]);
    });

    it("powiadamia tylko znajomych, a przy prywatnym pinie nikogo", async () => {
        const friend = await createUser("friend");
        await befriend(author, friend);
        await follow(await createUser("follower"), author);

        await drop(1, { visibility: "private" });
        expect(await prisma.notification.count()).toBe(0);

        await drop(2, { visibility: "friends" });
        expect(await prisma.notification.findMany()).toMatchObject([{ recipient_id: friend.id, type: "friend_pin" }]);
    });

    // Inne numery utworów niż wyżej, bo deezerService trzyma odpowiedzi w cache
    it("nieistniejący utwór daje 404", async () => {
        fetchMock.mockImplementation(async () => json({ error: { code: 800, message: "no data" } }));
        expect((await drop(901)).status).toBe(404);
    });

    it("awaria Deezera daje 502 i niczego nie zapisuje", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        fetchMock.mockImplementation(async () => json({}, 503));
        expect((await drop(902)).status).toBe(502);
        expect(await prisma.pin.count()).toBe(0);
    });
});
