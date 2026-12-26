import multer from "multer";
import type { Request, Response } from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { getAlbum, getArtist, getArtistAlbums, getTrack, searchArtists } from "../src/services/deezerService.js";

describe("errorHandler", () => {
    const res = { status: vi.fn(), json: vi.fn() };
    beforeEach(() => {
        res.status.mockReset().mockReturnThis();
        res.json.mockReset().mockReturnThis();
    });
    const handle = (err: unknown) => errorHandler(err, {} as Request, res as unknown as Response, vi.fn());

    it.each([["LIMIT_FILE_SIZE", 413], ["LIMIT_UNEXPECTED_FILE", 400]] as const)("multer %s daje %i", (code, status) => {
        handle(new multer.MulterError(code));
        expect(res.status).toHaveBeenCalledWith(status);
    });

    it("nieznany błąd daje 500 bez szczegółów", () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        handle(new Error("SECRET"));
        expect(res.status).toHaveBeenCalledWith(500);
        expect(res.json).toHaveBeenCalledWith({ success: false, error: "Internal server error" });
        log.mockRestore();
    });
});

describe("deezerService: adresy i cache", () => {
    const fetchMock = vi.fn();
    beforeEach(() => {
        fetchMock.mockReset().mockImplementation(async () => new Response("{}"));
        vi.stubGlobal("fetch", fetchMock);
    });
    afterEach(() => vi.unstubAllGlobals());

    it("pyta właściwe adresy", async () => {
        await getArtist(1);
        await getArtistAlbums(1);
        await getAlbum(2);
        await searchArtists("x");
        expect(fetchMock.mock.calls.map(([url]) => url.pathname))
            .toEqual(["/artist/1", "/artist/1/albums", "/album/2", "/search/artist"]);
    });

    it("po 500 wpisach wyrzuca ten najdawniej używany", async () => {
        for (let id = 10_000; id < 10_500; id++) await getTrack(id); // zapełnia cały cache
        await getTrack(10_000);  // użyty ponownie, więc przestaje być najstarszy
        await getTrack(99_999);  // brakuje miejsca: wypada 10_001
        fetchMock.mockClear();

        await getTrack(10_000);
        expect(fetchMock).not.toHaveBeenCalled();
        await getTrack(10_001);
        expect(fetchMock).toHaveBeenCalledOnce();
    });
});
