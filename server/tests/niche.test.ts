import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.mock podmienia cały moduł. Vitest przenosi te wywołania na początek pliku,
// dlatego obiekty używane w środku tworzymy przez vi.hoisted.
const { artist, deezer } = vi.hoisted(() => ({
    artist: { findUnique: vi.fn(), update: vi.fn() },
    deezer: { getTrack: vi.fn(), getArtist: vi.fn() },
}));
vi.mock("../src/lib/prisma.js", () => ({ prisma: { artist } }));
vi.mock("../src/services/deezerService.js", () => deezer);

import { nicheScore, nicheScoreOfDeezerTrack } from "../src/services/niche.js";

const DAY_MS = 24 * 60 * 60 * 1000;

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {}); // kod celowo loguje błędy
    deezer.getTrack.mockResolvedValue({ id: 1, artist: { id: 10, name: "Main" } });
});

describe("nicheScore", () => {
    it("daje 1 artyście bez fanów", () => {
        expect(nicheScore(0)).toBe(1);
    });

    it("maleje wraz z popularnością", () => {
        expect(nicheScore(100)).toBeGreaterThan(nicheScore(10_000));
        // toBeCloseTo zamiast toBe, bo ułamki w JS są niedokładne (0.1 + 0.2 !== 0.3)
        expect(nicheScore(999)).toBeCloseTo(1 - 3 / 7);
    });

    it("nie schodzi poniżej 0", () => {
        expect(nicheScore(50_000_000)).toBe(0);
    });
});

describe("nicheScoreOfDeezerTrack", () => {
    it("używa świeżej liczby fanów z bazy i nie pyta Deezera", async () => {
        artist.findUnique.mockResolvedValue({ id: "a", fans: 999, fans_updated_at: new Date() });

        expect(await nicheScoreOfDeezerTrack(1)).toBeCloseTo(nicheScore(999));
        expect(deezer.getArtist).not.toHaveBeenCalled();
    });

    it("odświeża liczbę fanów starszą niż 30 dni", async () => {
        artist.findUnique.mockResolvedValue({
            id: "a", fans: 1, fans_updated_at: new Date(Date.now() - 31 * DAY_MS),
        });
        deezer.getArtist.mockResolvedValue({ nb_fan: 999 });

        expect(await nicheScoreOfDeezerTrack(1)).toBeCloseTo(nicheScore(999));
        expect(artist.update).toHaveBeenCalledWith({
            where: { id: "a" },
            data: { fans: 999, fans_updated_at: expect.any(Date) },
        });
    });

    it("gdy Deezer nie działa, używa starej liczby", async () => {
        artist.findUnique.mockResolvedValue({ id: "a", fans: 999, fans_updated_at: null });
        deezer.getArtist.mockRejectedValue(new Error("down"));

        expect(await nicheScoreOfDeezerTrack(1)).toBeCloseTo(nicheScore(999));
    });

    it("nieznana popularność nie daje bonusu", async () => {
        artist.findUnique.mockResolvedValue(null);
        deezer.getArtist.mockRejectedValue(new Error("down"));

        expect(await nicheScoreOfDeezerTrack(1)).toBe(0);
    });

    it("za głównego artystę uznaje pierwszego z contributors", async () => {
        deezer.getTrack.mockResolvedValue({
            id: 1, artist: { id: 10, name: "A" }, contributors: [{ id: 77, name: "B" }],
        });
        artist.findUnique.mockResolvedValue(null);
        deezer.getArtist.mockResolvedValue({ nb_fan: 0 });

        await nicheScoreOfDeezerTrack(1);
        expect(deezer.getArtist).toHaveBeenCalledWith(77);
    });
});
