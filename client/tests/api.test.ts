import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount, login, register } from "@/src/api/auth";
import { parseApiError } from "@/src/api/errors";
import { PinNotFoundError, createPin, fetchPinDetails, setPinLiked } from "@/src/api/pins";

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock); // żaden test nie wysyła prawdziwego żądania
});

describe("parseApiError", () => {
    it("przepuszcza zwykły tekst", () => {
        expect(parseApiError("Nope", ["bio"])).toEqual({ error: "Nope", fieldErrors: {} });
    });

    it("bierze pierwszy błąd każdego znanego pola", () => {
        const error = { formErrors: [], fieldErrors: { bio: ["Too long", "Other"], hacker: ["x"] } };
        expect(parseApiError(error, ["bio"])).toEqual({ error: null, fieldErrors: { bio: "Too long" } });
    });

    it("ma komunikat awaryjny", () => {
        expect(parseApiError(undefined, []).error).toBe("Something went wrong");
    });
});

describe("login", () => {
    const credentials = { identifier: "jan", password: "secret123" };

    it("wysyła dane razem z ciasteczkami", async () => {
        fetchMock.mockResolvedValue(json({ success: true }));

        expect(await login(credentials)).toEqual({ ok: true });
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("http://api.test/api/account/login");
        expect(init).toMatchObject({ method: "POST", credentials: "include" });
        expect(JSON.parse(init.body)).toEqual(credentials);
    });

    it("pokazuje błąd z serwera", async () => {
        fetchMock.mockResolvedValue(json({ error: "Invalid credentials" }, 401));
        expect(await login(credentials)).toEqual({ ok: false, error: "Invalid credentials" });
    });

    it("radzi sobie z odpowiedzią, która nie jest JSON-em", async () => {
        fetchMock.mockResolvedValue(new Response("<html>", { status: 502 }));
        expect(await login(credentials)).toEqual({ ok: false, error: "Something went wrong" });
    });

    it("radzi sobie z brakiem sieci", async () => {
        fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
        expect(await login(credentials)).toEqual({ ok: false, error: "Network error - try again" });
    });
});

it("register przypisuje błędy do pól", async () => {
    fetchMock.mockResolvedValue(json({ error: { formErrors: [], fieldErrors: { email: ["Bad email"] } } }, 400));
    const result = await register({ username: "jan", email: "x", password: "12345678" });
    expect(result).toMatchObject({ ok: false, error: null, fieldErrors: { email: "Bad email" } });
});

it("deleteAccount oddziela błąd hasła od błędu ogólnego", async () => {
    fetchMock.mockResolvedValue(json({ error: { fieldErrors: { password: ["Incorrect password"] } } }, 403));
    expect(await deleteAccount("x")).toEqual({ ok: false, error: null, passwordError: "Incorrect password" });
});

describe("piny", () => {
    it("createPin zamienia camelCase na snake_case", async () => {
        fetchMock.mockResolvedValue(json({ success: true, pin: { id: "p1" } }));
        const result = await createPin({
            deezerTrackId: 7, lat: 1, lon: 2, description: "hi", visibility: "public", hue: 135,
        });

        expect(result).toEqual({ ok: true, pinId: "p1" });
        expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toHaveProperty("deezer_track_id", 7);
    });

    it.each([400, 404])("fetchPinDetails: status %i to PinNotFoundError", async (status) => {
        fetchMock.mockResolvedValue(json({}, status));
        await expect(fetchPinDetails("p1")).rejects.toBeInstanceOf(PinNotFoundError);
    });

    it("fetchPinDetails tłumaczy odpowiedź serwera na model aplikacji", async () => {
        fetchMock.mockResolvedValue(json({
            success: true,
            pin: {
                id: "p1", lat: 1, lon: 2, hue: 3, description: "", publish_date: "2026-01-01", visibility: "public",
                user: { display_name: null, avatar_key: "avatars/a.webp", user: { username: "jan" } },
                track: { name: "T", deezer_id: "42", album: { name: "A", cover_url: null }, artists: [{ artist: { name: "X" } }] },
                _count: { likes: 4, comments: 5 },
                liked_by_me: true,
            },
        }));

        expect(await fetchPinDetails("p1")).toMatchObject({
            author: { username: "jan", avatarUrl: "http://storage.test/avatars/a.webp" },
            track: { deezerId: 42, artists: ["X"] }, // tekst "42" stał się liczbą
            likeCount: 4,
            canDelete: false, // serwer nie przysłał pola
        });
    });

    it.each([[true, "POST"], [false, "DELETE"]])("setPinLiked(%s) wysyła %s", async (liked, method) => {
        fetchMock.mockResolvedValue(json({}));
        expect(await setPinLiked("p1", liked)).toBe(true);
        expect(fetchMock.mock.calls[0][1].method).toBe(method);
    });
});
