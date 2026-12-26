// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as signout } from "@/app/(app)/signout/route";
import { logout } from "@/src/actions/auth";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getNotificationsPage, getUnreadCount } from "@/src/api/server/notifications";
import { getFollowList, getProfilePins, getPublicProfile } from "@/src/api/server/profile";
import { serverFetch } from "@/src/api/server/serverFetch";

const { cookieStore, redirect } = vi.hoisted(() => ({
    cookieStore: { get: vi.fn(), delete: vi.fn() },
    redirect: vi.fn(),
}));
// "server-only" celowo rzuca błąd poza serwerem Next.js, więc w testach go wyłączamy
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("next/navigation", () => ({ redirect }));

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    cookieStore.get.mockReturnValue({ value: "jwt" });
});

describe("serverFetch", () => {
    it("przekazuje ciasteczko użytkownika i wyłącza cache", async () => {
        await serverFetch("/api/x", { headers: { "X-Test": "1" } });
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("http://api.test/api/x");
        expect(init.headers.get("Cookie")).toBe("token=jwt");
        expect(init.headers.get("X-Test")).toBe("1");
        expect(init.cache).toBe("no-store"); // cache mógłby pokazać dane innego użytkownika
    });

    it("gość nie wysyła ciasteczka", async () => {
        cookieStore.get.mockReturnValue(undefined);
        await serverFetch("/api/x");
        expect(fetchMock.mock.calls[0][1].headers.has("Cookie")).toBe(false);
    });
});

describe("wartość zastępcza przy błędzie serwera i braku sieci", () => {
    const query = { sort: "newest", offset: 0, limit: 4 } as const;
    it.each([
        ["getCurrentUser", () => getCurrentUser(), null],
        ["getUnreadCount", () => getUnreadCount(), 0],
        ["getNotificationsPage", () => getNotificationsPage(), null],
        ["getProfilePins", () => getProfilePins("me", query), null],
        ["getFollowList", () => getFollowList("me", "followers"), null],
    ])("%s", async (_name, action, fallback) => {
        fetchMock.mockResolvedValueOnce(json({}, 500));
        expect(await action()).toBe(fallback);
        fetchMock.mockRejectedValueOnce(new Error("offline"));
        expect(await action()).toBe(fallback);
    });

    it("success: false też jest błędem", async () => {
        fetchMock.mockImplementation(async () => json({ success: false }));
        expect(await getUnreadCount()).toBe(0);
        expect(await getNotificationsPage()).toBeNull();
    });
});

describe("poprawne odpowiedzi", () => {
    const level = { xp: 0, level: 1, level_start: 0, next_level_at: 50 };

    it("getCurrentUser", async () => {
        fetchMock.mockResolvedValue(json({ profile: {
            avatar_key: "a.webp", display_name: "Jan", bio: null, user: { username: "jan" },
            _count: { followers: 1, following: 2, pins: 3 }, level,
        } }));
        expect(await getCurrentUser()).toMatchObject({
            username: "jan", displayName: "Jan", avatarUrl: "http://storage.test/a.webp", followers: 1, following: 2, pins: 3,
        });
    });

    it("powiadomienia, piny i listy", async () => {
        fetchMock.mockResolvedValueOnce(json({ success: true, count: 4 }));
        expect(await getUnreadCount()).toBe(4);
        fetchMock.mockResolvedValueOnce(json({ success: true, notifications: [], next_cursor: null }));
        expect(await getNotificationsPage()).toEqual({ notifications: [], nextCursor: null });
        fetchMock.mockResolvedValueOnce(json({ pins: [], has_more: false }));
        expect(await getProfilePins("me", { sort: "newest", offset: 0, limit: 4 })).toEqual({ pins: [], hasMore: false });
        fetchMock.mockResolvedValueOnce(json({ users: [] }));
        expect(await getFollowList("me", "following")).toEqual([]);
        expect(fetchMock.mock.lastCall![0]).toBe("http://api.test/api/profile/me/following?limit=100");
    });

    it("getPublicProfile: 404 to null, ale 500 to wyjątek", async () => {
        fetchMock.mockResolvedValueOnce(json({ profile: {
            id: "1", username: "ola", display_name: null, avatar_key: null, bio: null, level,
            _count: { followers: 0, following: 0, pins: 0 }, is_me: false, followed_by_me: false, follows_me: false,
        } }));
        expect(await getPublicProfile("ola")).toMatchObject({ id: "1", username: "ola" });
        fetchMock.mockResolvedValueOnce(json({}, 404));
        expect(await getPublicProfile("nikt")).toBeNull();
        // inaczej awaria serwera wyglądałaby jak "nie ma takiego użytkownika"
        fetchMock.mockResolvedValueOnce(json({}, 500));
        await expect(getPublicProfile("ola")).rejects.toThrow("500");
    });
});

describe("wylogowanie", () => {
    it("GET /signout usuwa token i przekierowuje", async () => {
        const res = await signout(new Request("http://localhost:3000/signout"));
        expect(cookieStore.delete).toHaveBeenCalledWith("token");
        expect(res.headers.get("location")).toBe("http://localhost:3000/auth");
    });

    it("akcja logout", async () => {
        await logout();
        expect(cookieStore.delete).toHaveBeenCalledWith("token");
        expect(redirect).toHaveBeenCalledWith("/auth");
    });
});

describe("config/env", () => {
    it("brak zmiennych zatrzymuje aplikację z czytelnym błędem", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "to nie adres");
        vi.resetModules();
        await expect(import("@/src/config/env")).rejects.toThrow("Invalid environment variables");
        vi.unstubAllEnvs();
        log.mockRestore();
    });
});
