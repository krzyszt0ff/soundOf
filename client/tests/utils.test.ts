import { describe, expect, it } from "vitest";
import { parseCoord } from "@/src/utils/coords";
import { resizeCover } from "@/src/utils/cover";
import { formatCount, formatDate, formatDistance, formatRelativeTime } from "@/src/utils/format";
import { MAX_IMAGE_BYTES, validateImage } from "@/src/utils/imageFile";
import { pinHref, profileHref } from "@/src/utils/routes";
import { streamingLinks } from "@/src/utils/streaming";

describe("parseCoord", () => {
    it.each([
        ["53.13", 53.13],
        ["-90", -90],
        ["0", 0], // 0 to poprawna współrzędna, choć w JS jest "falsy"
        ["90.1", null],
        ["", null],
        ["abc", null],
        ["Infinity", null],
        [["1", "2"], null], // ?lat=1&lat=2 daje w Next.js tablicę
        [undefined, null],
    ])("parseCoord(%o) = %o", (input, expected) => {
        expect(parseCoord(input, 90)).toBe(expected);
    });
});

describe("format", () => {
    it("formatDate: dzień/miesiąc/rok", () => {
        expect(formatDate("2026-03-05T12:00:00Z")).toBe("05/03/2026");
    });

    it.each([[999, "999"], [1200, "1.2K"], [3_400_000, "3.4M"]])("formatCount(%i) = %s", (n, text) => {
        expect(formatCount(n)).toBe(text);
    });

    it.each([[3, "10 m"], [944, "940 m"], [950, "1 km"], [1530, "1.5 km"]])("formatDistance(%i) = %s", (m, text) => {
        expect(formatDistance(m)).toBe(text);
    });

    // "now" jest parametrem funkcji, więc test nie zależy od prawdziwego zegara
    const now = Date.parse("2026-06-15T12:00:00Z");
    it.each([
        ["2026-06-15T11:59:30Z", "just now"],
        ["2026-06-15T11:55:00Z", "5 min. ago"],
        ["2026-06-15T09:00:00Z", "3 hr. ago"],
        ["2026-06-14T12:00:00Z", "yesterday"],
    ])("formatRelativeTime(%s) = %s", (iso, text) => {
        expect(formatRelativeTime(iso, now)).toBe(text);
    });
});

describe("validateImage", () => {
    const file = (type: string, size: number) => new File([new Uint8Array(size)], "a", { type });

    it("przyjmuje PNG o maksymalnym rozmiarze", () => {
        expect(validateImage(file("image/png", MAX_IMAGE_BYTES))).toBeNull();
    });
    it("odrzuca zły typ", () => expect(validateImage(file("image/gif", 1))).toMatch(/JPG, PNG or WebP/));
    it("odrzuca za duży plik", () => {
        expect(validateImage(file("image/png", MAX_IMAGE_BYTES + 1))).toMatch(/5 MB/);
    });
});

describe("linki", () => {
    it("profileHref koduje znaki specjalne", () => expect(profileHref("a/b")).toBe("/u/a%2Fb"));

    it("pinHref zaokrągla współrzędne i zapisuje lon jako lng", () => {
        expect(pinHref({ id: "p1", lat: 53.1234567, lon: 23 })).toBe("/?pin=p1&lat=53.12346&lng=23.00000");
    });

    it("resizeCover podmienia rozmiar i przepuszcza null", () => {
        expect(resizeCover("https://cdn/1000x1000-0.jpg", 56)).toBe("https://cdn/56x56-0.jpg");
        expect(resizeCover(null, 56)).toBeNull();
    });

    it("streamingLinks pomija Deezera bez deezerId", () => {
        const track = { title: "One More Time", artists: ["Daft Punk"], deezerId: null };
        expect(streamingLinks(track).map((l) => l.label)).toEqual(["Spotify", "YouTube Music"]);
        expect(streamingLinks({ ...track, deezerId: 5 })[0].href).toBe("https://www.deezer.com/track/5");
    });
});
