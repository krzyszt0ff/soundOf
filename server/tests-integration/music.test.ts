import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, BIALYSTOK, api, createUser } from "./helpers/data.js";

// deezerService trzyma odpowiedzi w cache, więc każdy test używa innych zapytań i numerów utworów
const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

let user: TestUser;

beforeEach(async () => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});
    user = await createUser("jan");
});
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const search = (query: string) => api(user, "get", `/music/search/tracks?${query}`);

describe("wyszukiwanie utworów", () => {
    it("tłumaczy odpowiedź Deezera na format aplikacji", async () => {
        fetchMock.mockResolvedValue(json({
            total: 1,
            data: [{
                id: 7, title: "One More Time", duration: 320, artist: { id: 1, name: "Daft Punk" },
                album: { id: 2, title: "Discovery", cover_small: "small.jpg" },
            }],
        }));

        const res = await search("q=daft&limit=5");

        expect(res.body.tracks).toEqual([{
            deezer_id: 7, title: "One More Time", artist: "Daft Punk", album: "Discovery",
            cover_small: "small.jpg", cover_medium: null, duration_s: 320, // brak okładki to null, a nie undefined
        }]);
        const url: URL = fetchMock.mock.calls[0][0];
        expect(url.pathname).toBe("/search/track");
        expect(Object.fromEntries(url.searchParams)).toEqual({ q: "daft", limit: "5", index: "0" });
    });

    it.each(["q=a", "q=", "", "q=daft&limit=51"])("złe zapytanie (%s) daje 400 i nie pyta Deezera", async (query) => {
        expect((await search(query)).status).toBe(400);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it("awaria Deezera daje 502", async () => {
        fetchMock.mockRejectedValue(new TypeError("fetch failed"));
        expect((await search("q=awaria")).status).toBe(502);
    });

    it("wymaga zalogowania", async () => {
        expect((await api(null, "get", "/music/search/tracks?q=daft")).status).toBe(401);
    });
});

describe("podgląd utworu", () => {
    it("przekierowuje do pliku MP3 i zabrania zapisywania adresu", async () => {
        fetchMock.mockResolvedValue(json({ id: 501, preview: "https://cdn.test/a.mp3" }));
        const res = await api(user, "get", "/music/tracks/501/preview/audio");
        expect(res.status).toBe(302);
        expect(res.headers.location).toBe("https://cdn.test/a.mp3");
        expect(res.headers["cache-control"]).toBe("no-store"); // linki Deezera wygasają
    });

    it.each([
        ["brak podglądu", 502, { id: 502, preview: "" }, 404],
        ["nieznany utwór", 503, { error: { code: 800, message: "no data" } }, 404],
        ["limit zapytań Deezera", 504, { error: { code: 4, message: "Quota" } }, 502],
    ])("%s", async (_name, id, body, status) => {
        fetchMock.mockImplementation(async () => json(body));
        expect((await api(user, "get", `/music/tracks/${id}/preview`)).status).toBe(status);
        expect((await api(user, "get", `/music/tracks/${id}/preview/audio`)).status).toBe(status);
    });
});

describe("ostatnie utwory", () => {
    // Pin z konkretnym utworem i datą. Numer utworu służy też za numer w albumie.
    async function pinTrack(owner: TestUser, deezerId: number, day: number) {
        const track = await prisma.track.upsert({
            where: { deezer_id: String(deezerId) },
            update: {},
            create: {
                name: `Track ${deezerId}`, deezer_id: String(deezerId), duration_in_s: 100, position_in_album: 1,
                album: {
                    create: {
                        name: "Album", release_date: new Date("2020-01-01"),
                        cover_url: "https://cdn.test/1000x1000-000000-80-0-0.jpg",
                    },
                },
            },
        });
        await prisma.pin.create({
            data: { ...BIALYSTOK, description: "", user_id: owner.id, track_id: track.id, publish_date: new Date(2026, 0, day) },
        });
    }

    const recent = async () => (await api(user, "get", "/music/tracks/recent")).body.tracks;

    it("od najnowszego, bez powtórek i bez cudzych", async () => {
        await pinTrack(user, 1, 1);
        await pinTrack(user, 2, 2);
        await pinTrack(user, 1, 3); // ponownie utwór 1, więc wskakuje na początek
        await pinTrack(await createUser("ola"), 3, 4);

        const tracks = await recent();
        expect(tracks.map((t: { deezer_id: number }) => t.deezer_id)).toEqual([1, 2]);
        expect(tracks[0].cover_small).toBe("https://cdn.test/56x56-000000-80-0-0.jpg");
    });

    it("zwraca najwyżej 8", async () => {
        for (let i = 1; i <= 9; i++) await pinTrack(user, i, i);
        expect((await recent()).map((t: { deezer_id: number }) => t.deezer_id)).toEqual([9, 8, 7, 6, 5, 4, 3, 2]);
    });

    it("bez pinów zwraca pustą listę", async () => {
        expect(await recent()).toEqual([]);
    });
});
