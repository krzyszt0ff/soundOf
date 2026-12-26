import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock = vi.fn();
let deezer: typeof import("../src/services/deezerService.js");

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); // sterujemy zegarem, żeby nie czekać 5 minut
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    // Cache to zmienna modułu, więc przeżywa między testami. Import od nowa daje pusty cache.
    vi.resetModules();
    deezer = await import("../src/services/deezerService.js");
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

describe("deezerService", () => {
    it("drugie takie samo zapytanie bierze z cache", async () => {
        fetchMock.mockResolvedValue(json({ id: 1 }));
        await deezer.getTrack(1);
        expect(await deezer.getTrack(1)).toEqual({ id: 1 });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("po 5 minutach pyta ponownie", async () => {
        fetchMock.mockImplementation(async () => json({ id: 1 }));
        await deezer.getTrack(1);
        vi.setSystemTime(Date.now() + 5 * 60 * 1000);
        await deezer.getTrack(1);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("ujednolica zapytanie, więc różny zapis trafia w ten sam cache", async () => {
        fetchMock.mockImplementation(async () => json({ data: [], total: 0 }));
        await deezer.searchTracks("  Daft   PUNK ");
        await deezer.searchTracks("daft punk");
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][0].searchParams.get("q")).toBe("daft punk");
    });

    it("rzuca DeezerError przy błędzie HTTP", async () => {
        fetchMock.mockResolvedValue(json({}, 503));
        await expect(deezer.getTrack(1)).rejects.toThrow("Deezer responded with 503");
    });

    it("wykrywa błąd ukryty w odpowiedzi 200 i nie zapisuje go w cache", async () => {
        fetchMock.mockResolvedValueOnce(json({ error: { message: "Quota", code: 4 } }));
        await expect(deezer.getTrack(1)).rejects.toMatchObject({ name: "DeezerError", code: 4 });

        fetchMock.mockResolvedValueOnce(json({ id: 1 }));
        await expect(deezer.getTrack(1)).resolves.toEqual({ id: 1 });
    });
});

describe("resizeDeezerCover", () => {
    it("podmienia rozmiar w adresie", () => {
        expect(deezer.resizeDeezerCover("https://cdn/x/1000x1000-000000-80-0-0.jpg", 250))
            .toBe("https://cdn/x/250x250-000000-80-0-0.jpg");
    });
    it("przepuszcza null", () => expect(deezer.resizeDeezerCover(null, 250)).toBeNull());
});
