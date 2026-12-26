import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount, register } from "@/src/api/auth";
import { deleteComment, fetchComments, postComment } from "@/src/api/comments";
import { dismissPin, fetchFeed, markPinsSeen } from "@/src/api/feed";
import { fetchDropXpPreview, fetchRecentTracks, previewAudioUrl, searchTracks } from "@/src/api/music";
import {
    clearNotifications, deleteNotification, fetchNotifications, fetchUnreadCount, markNotificationsRead,
} from "@/src/api/notifications";
import { createPin, deletePin, fetchPinDetails, fetchPinsInBounds, reportPin, setPinLiked } from "@/src/api/pins";
import {
    fetchProfilePins, parsePinSort, removeAvatar, searchProfiles, setFollowing, toPublicProfile, updateProfile, uploadAvatar,
} from "@/src/api/profile";
import { parseRealtimeMessage, realtimeUrl } from "@/src/api/realtime";

const API = "http://api.test";
const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const lastCall = () => {
    const [url, init] = fetchMock.mock.lastCall!;
    return { url: String(url), init: init as RequestInit, body: init?.body ? JSON.parse(init.body) : undefined };
};

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
});

describe("proste akcje: true, gdy serwer potwierdzi, false przy błędzie i braku sieci", () => {
    it.each([
        ["setPinLiked", () => setPinLiked("p/1", true), "POST", "/api/pins/p%2F1/like"],
        ["deletePin", () => deletePin("p1"), "DELETE", "/api/pins/p1"],
        ["reportPin", () => reportPin("p1", "spam", "x"), "POST", "/api/pins/p1/report"],
        ["deleteComment", () => deleteComment("p1", "c1"), "DELETE", "/api/pins/p1/comment/c1"],
        ["dismissPin", () => dismissPin("p1"), "POST", "/api/feed/dismiss"],
        ["setFollowing true", () => setFollowing("u1", true), "POST", "/api/profile/u1/follow"],
        ["setFollowing false", () => setFollowing("u1", false), "DELETE", "/api/profile/u1/follow"],
        ["removeAvatar", () => removeAvatar(), "DELETE", "/api/profile/me/avatar"],
        ["markNotificationsRead", () => markNotificationsRead(["n1"]), "POST", "/api/notifications/read"],
        ["clearNotifications", () => clearNotifications(), "DELETE", "/api/notifications"],
        ["deleteNotification", () => deleteNotification("n1"), "DELETE", "/api/notifications/n1"],
    ] as const)("%s", async (_name, action, method, path) => {
        fetchMock.mockResolvedValueOnce(json({}));
        expect(await action()).toBe(true);
        expect(lastCall().url).toBe(API + path);
        expect(lastCall().init).toMatchObject({ method, credentials: "include" });

        fetchMock.mockResolvedValueOnce(json({}, 500));
        expect(await action()).toBe(false);
        fetchMock.mockRejectedValueOnce(new TypeError("offline"));
        expect(await action()).toBe(false);
    });
});

describe("pobieranie danych rzuca błąd, gdy serwer odmówi", () => {
    const bounds = { minLat: 1, maxLat: 2, minLon: 3, maxLon: 4 };
    it.each([
        ["fetchFeed", () => fetchFeed({ cursor: "c" })],
        ["fetchComments", () => fetchComments("p1")],
        ["searchTracks", () => searchTracks("daft")],
        ["fetchRecentTracks", () => fetchRecentTracks()],
        ["fetchDropXpPreview", () => fetchDropXpPreview(1)],
        ["fetchNotifications", () => fetchNotifications()],
        ["fetchPinsInBounds", () => fetchPinsInBounds(bounds, "all")],
        ["fetchPinDetails", () => fetchPinDetails("p1")],
        ["searchProfiles", () => searchProfiles("ola")],
        ["fetchProfilePins", () => fetchProfilePins("u1", { sort: "newest", offset: 0, limit: 5 })],
    ])("%s", async (_name, action) => {
        fetchMock.mockResolvedValue(json({ success: false, error: "x" }, 500));
        await expect(action()).rejects.toThrow();
    });
});

describe("feed", () => {
    it("pierwsza strona wysyła pozycję, następna tylko kursor", async () => {
        fetchMock.mockImplementation(async () => json({ success: true, pins: [], next_cursor: "abc" }));
        expect(await fetchFeed({ lat: 1, lon: 2, includeSeen: true }, { limit: 2 })).toEqual({ pins: [], nextCursor: "abc" });
        expect(lastCall().url).toBe(`${API}/api/feed?lat=1.000000&lon=2.000000&include_seen=true&limit=2`);
        await fetchFeed({ cursor: "abc" });
        expect(lastCall().url).toBe(`${API}/api/feed?cursor=abc`);
    });

    it("markPinsSeen dzieli piny na paczki po 100 i nie przejmuje się błędem", async () => {
        fetchMock.mockRejectedValue(new Error("offline"));
        markPinsSeen(Array.from({ length: 250 }, (_, i) => `p${i}`));
        const sizes = fetchMock.mock.calls.map(([, init]) => JSON.parse(init.body).pin_ids.length);
        expect(sizes).toEqual([100, 100, 50]);
        expect(lastCall().init.keepalive).toBe(true); // żądanie przeżyje zamknięcie karty
    });
});

describe("piny", () => {
    it("fetchPinsInBounds tłumaczy odpowiedź", async () => {
        fetchMock.mockResolvedValue(json({ pins: [{
            id: "p1", lat: 1, lon: 2, hue: 3, publish_date: "2026-01-01",
            user: { display_name: "Ola", user: { username: "ola" } },
            track: { name: "T", album: { cover_url: null }, artists: [{ artist: { name: "X" } }] },
        }] }));
        expect(await fetchPinsInBounds({ minLat: 1, maxLat: 2, minLon: 3, maxLon: 4 }, "mine")).toEqual([{
            id: "p1", lat: 1, lon: 2, hue: 3, publishedAt: "2026-01-01", trackName: "T", artists: ["X"], coverUrl: null,
            author: { username: "ola", displayName: "Ola" },
        }]);
        expect(new URL(lastCall().url).searchParams.get("scope")).toBe("mine");
    });

    const data = { deezerTrackId: 1, lat: 1, lon: 2, description: "", visibility: "public", hue: 1 } as const;
    it.each([
        ["tekst z serwera", () => json({ success: false, error: "Track not found" }, 404), "Track not found"],
        ["błędy pól", () => json({ success: false, error: { fieldErrors: {} } }, 400), "Some fields are invalid"],
        ["odpowiedź bez JSON-a", () => new Response("<html>"), "Couldn't reach the server. Check your connection."],
    ])("createPin: %s", async (_name, response, error) => {
        fetchMock.mockResolvedValue(response());
        expect(await createPin(data)).toEqual({ ok: false, error });
    });
});

describe("komentarze", () => {
    const server = {
        id: "c1", comment: "hej", publish_date: "2026-01-01", can_delete: true,
        user: { display_name: null, avatar_key: "a.webp", user: { username: "ola" } },
    };
    const client = {
        id: "c1", text: "hej", publishedAt: "2026-01-01", canDelete: true,
        author: { username: "ola", displayName: null, avatarUrl: "http://storage.test/a.webp" },
    };

    it("pobiera i dodaje", async () => {
        fetchMock.mockResolvedValueOnce(json({ success: true, comments: [server] }));
        expect(await fetchComments("p1")).toEqual([client]);
        fetchMock.mockResolvedValueOnce(json({ success: true, comment: server }));
        expect(await postComment("p1", "hej")).toEqual({ ok: true, comment: client });
        expect(lastCall().body).toEqual({ comment: "hej" });
    });

    it("rozróżnia rodzaje błędów", async () => {
        fetchMock.mockResolvedValueOnce(json({ success: false, error: "Pin not found" }, 404));
        expect(await postComment("p1", "x")).toEqual({ ok: false, error: "Pin not found" });
        fetchMock.mockResolvedValueOnce(json({ success: false, error: {} }, 400));
        expect(await postComment("p1", "")).toEqual({ ok: false, error: "Comment can't be empty" });
        fetchMock.mockRejectedValueOnce(new Error("offline"));
        expect(await postComment("p1", "x")).toEqual({ ok: false, error: "Couldn't reach the server" });
    });
});

describe("muzyka", () => {
    it("tłumaczy utwory i podgląd XP", async () => {
        const track = { deezer_id: 1, title: "T", artist: "A", album: "B", cover_small: "s", cover_medium: null, duration_s: 9 };
        const expected = { deezerId: 1, title: "T", artist: "A", album: "B", coverSmall: "s", coverMedium: null, durationS: 9 };
        fetchMock.mockImplementation(async () => json({ success: true, tracks: [track] }));
        expect(await searchTracks("a b")).toEqual([expected]);
        expect(lastCall().url).toBe(`${API}/api/music/search/tracks?q=a+b&limit=10`);
        expect(await fetchRecentTracks()).toEqual([expected]);

        fetchMock.mockResolvedValue(json({ preview: { niche_score: 0.5, xp: 28, status: "ok" } }));
        expect(await fetchDropXpPreview(7)).toEqual({ nicheScore: 0.5, xp: 28, status: "ok" });
        expect(previewAudioUrl(7)).toBe(`${API}/api/music/tracks/7/preview/audio`);
    });
});

describe("profile", () => {
    it("uploadAvatar wysyła plik jako formularz", async () => {
        const file = new File(["x"], "a.png", { type: "image/png" });
        fetchMock.mockResolvedValueOnce(json({ success: true }));
        expect(await uploadAvatar(file)).toEqual({ ok: true });
        expect((fetchMock.mock.lastCall![1].body as FormData).get("avatar")).toBeInstanceOf(File);
        fetchMock.mockResolvedValueOnce(json({ error: "File too large" }, 413));
        expect(await uploadAvatar(file)).toEqual({ ok: false, error: "File too large" });
        fetchMock.mockResolvedValueOnce(new Response("", { status: 502 }));
        expect(await uploadAvatar(file)).toEqual({ ok: false, error: "Could not upload image" });
        fetchMock.mockRejectedValueOnce(new Error());
        expect(await uploadAvatar(file)).toEqual({ ok: false, error: "Network error - try again" });
    });

    it("updateProfile przypisuje błędy do pól", async () => {
        const data = { displayName: "J", username: "jan", bio: "b" };
        fetchMock.mockResolvedValueOnce(json({}));
        expect(await updateProfile(data)).toEqual({ ok: true });
        expect(lastCall().body).toEqual({ display_name: "J", username: "jan", bio: "b" });
        fetchMock.mockResolvedValueOnce(json({ error: { fieldErrors: { username: ["Taken"] } } }, 409));
        expect(await updateProfile(data)).toEqual({ ok: false, error: null, fieldErrors: { username: "Taken" } });
        fetchMock.mockRejectedValueOnce(new Error());
        expect(await updateProfile(data)).toMatchObject({ ok: false, error: "Network error - try again" });
    });

    it("searchProfiles i fetchProfilePins tłumaczą odpowiedzi", async () => {
        fetchMock.mockResolvedValueOnce(json({ profiles: [{
            id: "1", display_name: null, avatar_key: null, user: { username: "ola" },
            is_me: false, followed_by_me: true, follows_me: false,
        }] }));
        expect(await searchProfiles("ola")).toEqual([{
            id: "1", username: "ola", displayName: null, avatarUrl: null, isMe: false, followedByMe: true, followsMe: false,
        }]);

        fetchMock.mockResolvedValueOnce(json({ has_more: true, pins: [{
            id: "p1", publish_date: "d", lat: 1, lon: 2, _count: { likes: 3, comments: 4 },
            track: { name: "T", album: { cover_url: null }, artists: [] },
        }] }));
        expect(await fetchProfilePins("me", { sort: "likes", offset: 20, limit: 10 })).toMatchObject({
            hasMore: true, pins: [{ id: "p1", trackTitle: "T", likeCount: 3, commentCount: 4 }],
        });
        expect(lastCall().url).toBe(`${API}/api/profile/me/pins?sort=likes&offset=20&limit=10`);
    });

    it("toPublicProfile zmienia nazwy pól razem z poziomem", () => {
        expect(toPublicProfile({
            id: "1", username: "ola", display_name: "O", avatar_key: null, bio: null,
            _count: { followers: 1, following: 2, pins: 3 }, is_me: false, followed_by_me: true, follows_me: false,
            level: { xp: 60, level: 2, level_start: 50, next_level_at: 200 },
        })).toMatchObject({ followers: 1, following: 2, pins: 3, level: { level: 2, xp: 60, levelStart: 50, nextLevelAt: 200 } });
    });

    it.each([["likes", "likes"], ["bad", "newest"], [undefined, "newest"], [["likes"], "newest"]])(
        "parsePinSort(%o) = %s", (value, sort) => expect(parsePinSort(value)).toBe(sort));
});

describe("konto: brak sieci i niejasne błędy", () => {
    const data = { username: "jan", email: "a@b.c", password: "12345678" };
    it("register", async () => {
        fetchMock.mockResolvedValueOnce(json({}));
        expect(await register(data)).toEqual({ ok: true });
        fetchMock.mockResolvedValueOnce(json({ error: "Taken" }, 409));
        expect(await register(data)).toEqual({ ok: false, error: "Taken", fieldErrors: {} });
        fetchMock.mockResolvedValueOnce(new Response("", { status: 502 }));
        expect(await register(data)).toMatchObject({ ok: false, error: "Something went wrong" });
        fetchMock.mockRejectedValueOnce(new Error());
        expect(await register(data)).toMatchObject({ ok: false, error: "Network error - try again" });
    });
    it("deleteAccount", async () => {
        fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
        expect(await deleteAccount("x")).toEqual({ ok: true });
        fetchMock.mockResolvedValueOnce(json({ error: {} }, 500));
        expect(await deleteAccount("x")).toEqual({ ok: false, error: "Couldn't delete your account. Try again." });
        fetchMock.mockRejectedValueOnce(new Error());
        expect(await deleteAccount("x")).toMatchObject({ ok: false, error: expect.stringContaining("Couldn't reach") });
    });
});

describe("powiadomienia", () => {
    const server = {
        id: "n1", type: "pin_like", created_at: "d", read: false, comment: null,
        actor: { id: "1", username: "ola", display_name: null, avatar_key: "a.webp" },
        pin: { id: "p1", lat: 1, lon: 2, track_name: "T", cover_url: null },
    };
    const client = {
        id: "n1", type: "pin_like", createdAt: "d", read: false, comment: null,
        actor: { username: "ola", displayName: null, avatarUrl: "http://storage.test/a.webp" },
        pin: { id: "p1", lat: 1, lon: 2, trackName: "T", coverUrl: null },
    };

    it("pobiera stronę z kursorem", async () => {
        fetchMock.mockResolvedValue(json({ success: true, notifications: [server], next_cursor: "c2" }));
        expect(await fetchNotifications("c1")).toEqual({ notifications: [client], nextCursor: "c2" });
        expect(lastCall().url).toBe(`${API}/api/notifications?cursor=c1`);
    });

    it("bez listy id oznacza wszystkie, czyli nie wysyła treści", async () => {
        fetchMock.mockResolvedValue(json({}));
        await markNotificationsRead();
        expect(lastCall().init.body).toBeUndefined();
    });

    it("licznik: liczba albo null przy błędzie", async () => {
        fetchMock.mockResolvedValueOnce(json({ success: true, count: 3 }));
        expect(await fetchUnreadCount()).toBe(3);
        fetchMock.mockResolvedValueOnce(json({ success: false }));
        expect(await fetchUnreadCount()).toBeNull();
        fetchMock.mockRejectedValueOnce(new Error());
        expect(await fetchUnreadCount()).toBeNull();
    });

    it("parseRealtimeMessage tłumaczy znane wiadomości", () => {
        expect(realtimeUrl()).toBe("ws://api.test/ws");
        expect(parseRealtimeMessage(JSON.stringify({ type: "notification:new", notification: server, unread: 1 })))
            .toEqual({ type: "notification:new", notification: client, unread: 1 });
        expect(parseRealtimeMessage(JSON.stringify({ type: "notification:sync", unread: 0 })))
            .toEqual({ type: "notification:sync", unread: 0 });
        expect(parseRealtimeMessage(JSON.stringify({
            type: "xp:gained", amount: 5, reason: "pin_like", leveled_up: true,
            level: { xp: 60, level: 2, level_start: 50, next_level_at: 200 },
        }))).toMatchObject({ amount: 5, leveledUp: true, level: { nextLevelAt: 200 } });
    });

    it.each([[new Blob()], ["{zepsuty"], ["null"], ['{"type":"inne"}'], ['{"type":5}']])(
        "parseRealtimeMessage ignoruje %o", (raw) => expect(parseRealtimeMessage(raw)).toBeNull());
});
