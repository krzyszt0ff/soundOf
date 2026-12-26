import * as z from "zod";
import { describe, expect, it } from "vitest";
import { credentialsSchema } from "../src/schemas/credentialsSchema.js";
import { cursorParam, encodeCursor } from "../src/schemas/cursor.js";
import { encodeFeedCursor, feedQuerySchema } from "../src/schemas/feedSchemas.js";
import { boundsPinSchema, createPinSchema, reportPinSchema } from "../src/schemas/pinSchemas.js";
import { updateProfileSchema } from "../src/schemas/profileSchemas.js";

const ID = "3f2b8c1e-5d4a-4b6f-9c7e-1a2b3c4d5e6f";

describe("credentialsSchema", () => {
    const valid = { email: "a@b.com", username: "krzys_1", password: "12345678" };

    it("czyści i zmniejsza litery w e-mailu", () => {
        expect(credentialsSchema.parse({ ...valid, email: "  Jan@Example.COM " }).email).toBe("jan@example.com");
    });

    it.each([
        ["za krótka nazwa", { username: "ab" }],
        ["niedozwolony znak w nazwie", { username: "jan-k" }],
        ["zły e-mail", { email: "nope" }],
        ["hasło 7 znaków", { password: "1234567" }],
        ["hasło 73 znaki", { password: "x".repeat(73) }],
    ])("odrzuca: %s", (_name, change) => {
        // safeParse nie rzuca wyjątku, tylko zwraca { success: false }
        expect(credentialsSchema.safeParse({ ...valid, ...change }).success).toBe(false);
    });

    it("zapisuje nazwę użytkownika małymi literami", () => {
        expect(credentialsSchema.parse({ ...valid, username: "Krzys" }).username).toBe("krzys");
    });
});

describe("cursorParam", () => {
    const schema = cursorParam(z.object({ id: z.uuid() }));

    it("odczytuje to, co zapisał encodeCursor", () => {
        expect(schema.parse(encodeCursor({ id: ID }))).toEqual({ id: ID });
    });

    it.each([
        ["śmieci", "%%%"],
        ["poprawny JSON o złym kształcie", encodeCursor({ id: 5 })],
    ])("odrzuca: %s", (_name, value) => {
        expect(schema.safeParse(value).error?.issues[0].message).toBe("Invalid cursor");
    });
});

describe("feedQuerySchema", () => {
    it("pierwsza strona: zamienia tekst z URL na liczby i boolean", () => {
        expect(feedQuerySchema.parse({ lat: "53.1", lon: "23.1", include_seen: "true" }))
            .toEqual({ lat: 53.1, lon: 23.1, include_seen: true, limit: 10 });
    });

    it("kolejna strona: rozpakowuje kursor", () => {
        const cursor = { lat: 1, lon: 2, include_seen: false, d: 10, id: ID };
        expect(feedQuerySchema.parse({ cursor: encodeFeedCursor(cursor), limit: "5" })).toEqual({ cursor, limit: 5 });
    });
});

describe("schematy pinów", () => {
    it("createPinSchema uzupełnia wartości domyślne", () => {
        expect(createPinSchema.parse({ deezer_track_id: 1, lat: 0, lon: 0 }))
            .toMatchObject({ description: "", visibility: "public", hue: 135 });
    });

    it.each([{ lat: 91 }, { lon: -181 }, { hue: 360 }, { visibility: "secret" }])("createPinSchema odrzuca %o", (change) => {
        expect(createPinSchema.safeParse({ deezer_track_id: 1, lat: 0, lon: 0, ...change }).success).toBe(false);
    });

    it("boundsPinSchema odrzuca odwrócone granice", () => {
        const bounds = { minLat: "10", maxLat: "5", minLon: "0", maxLon: "1" };
        expect(boundsPinSchema.safeParse(bounds).success).toBe(false);
    });

    it("reportPinSchema zamienia puste szczegóły na null", () => {
        expect(reportPinSchema.parse({ reason: "spam", details: "   " }).details).toBeNull();
    });
});

it("updateProfileSchema pozwala zmienić jedno pole, a pusty tekst zamienia na null", () => {
    expect(updateProfileSchema.parse({ bio: "  " })).toEqual({ bio: null });
});
