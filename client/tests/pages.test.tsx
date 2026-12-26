import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AppLayout from "@/app/(app)/layout";
import MapPage from "@/app/(app)/page";
import DiscoverPage from "@/app/(app)/discover/page";
import DropPage from "@/app/(app)/drop/page";
import NotificationsPage from "@/app/(app)/notifications/page";
import MyConnectionsLayout from "@/app/(app)/profile/(connections)/layout";
import MyFollowersPage from "@/app/(app)/profile/(connections)/followers/page";
import MyFollowingPage from "@/app/(app)/profile/(connections)/following/page";
import EditPage from "@/app/(app)/profile/edit/page";
import FindPage from "@/app/(app)/profile/find/page";
import ProfilePage from "@/app/(app)/profile/page";
import MyPinsPage from "@/app/(app)/profile/pins/page";
import UserConnectionsLayout from "@/app/(app)/u/[username]/(connections)/layout";
import UserFollowersPage from "@/app/(app)/u/[username]/(connections)/followers/page";
import UserFollowingPage from "@/app/(app)/u/[username]/(connections)/following/page";
import UserNotFound from "@/app/(app)/u/[username]/not-found";
import UserPage from "@/app/(app)/u/[username]/page";
import UserPinsPage from "@/app/(app)/u/[username]/pins/page";
import AuthLayout from "@/app/(public)/auth/layout";
import AuthPage from "@/app/(public)/auth/page";
import ForgotPage from "@/app/(public)/auth/forgot-password/page";
import LoginPage from "@/app/(public)/auth/login/page";
import RegisterPage from "@/app/(public)/auth/register/page";
import RootLayout from "@/app/layout";
import manifest from "@/app/manifest";
import { getCurrentUser } from "@/src/api/server/currentUser";
import { getNotificationsPage, getUnreadCount } from "@/src/api/server/notifications";
import { getFollowList, getProfilePins, getPublicProfile } from "@/src/api/server/profile";
import type { CurrentUser, PublicProfile } from "@/src/types/user";
import { installBrowserFakes } from "./helpers/browser";
import { pinSummary } from "./helpers/data";

// Strony w Next.js to zwykłe funkcje async. Wywołujemy je sami i renderujemy to, co zwrócą.
vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({ Geist: () => ({ variable: "f1" }), Geist_Mono: () => ({ variable: "f2" }) }));
vi.mock("next/navigation", () => ({
    // prawdziwe redirect i notFound też przerywają stronę wyjątkiem
    redirect: (url: string) => { throw new Error(`REDIRECT ${url}`); },
    notFound: () => { throw new Error("NOT_FOUND"); },
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
    usePathname: () => "/",
}));
// next/dynamic ładuje komponent później, a mapa ma własne testy
vi.mock("next/dynamic", () => ({ default: () => () => <p>mapa</p> }));
vi.mock("@/src/api/server/currentUser", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/src/api/server/notifications", () => ({ getUnreadCount: vi.fn(), getNotificationsPage: vi.fn() }));
vi.mock("@/src/api/server/profile", () => ({ getProfilePins: vi.fn(), getFollowList: vi.fn(), getPublicProfile: vi.fn() }));
vi.mock("@/src/hooks/useGeolocation", () => ({ useGeolocation: () => ({ status: "locating", lastKnown: { lat: 1, lng: 2, accuracy: 5 } }) }));

const me: CurrentUser = {
    username: "jan", displayName: null, avatarUrl: null, bio: null, followers: 1, following: 2, pins: 3,
    level: { level: 1, xp: 0, levelStart: 0, nextLevelAt: 50 },
};
const ola: PublicProfile = { ...me, id: "u1", username: "ola", isMe: false, followedByMe: false, followsMe: true };

const show = async (page: ReactNode | Promise<ReactNode>) => render(await page);
// PageProps to typ generowany przez Next.js. Tu wystarczą same pola, których używa strona.
const props = (username = "ola", search: Record<string, string> = {}) =>
    ({ params: Promise.resolve({ username }), searchParams: Promise.resolve(search) }) as never;

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    vi.stubGlobal("WebSocket", class { close() {} });
    vi.mocked(getCurrentUser).mockResolvedValue(me);
    vi.mocked(getPublicProfile).mockResolvedValue(ola);
    vi.mocked(getUnreadCount).mockResolvedValue(2);
    vi.mocked(getProfilePins).mockResolvedValue({ pins: [pinSummary("1")], hasMore: false });
    vi.mocked(getFollowList).mockResolvedValue([]);
});

describe("ochrona stron", () => {
    it.each([
        ["layout aplikacji", () => AppLayout({ children: null })],
        ["mój profil", () => ProfilePage()],
        ["edycja", () => EditPage()],
        ["moje piny", () => MyPinsPage(props())],
        ["moje kontakty", () => MyConnectionsLayout({ children: null })],
    ])("%s: bez użytkownika wylogowuje", async (_name, page) => {
        vi.mocked(getCurrentUser).mockResolvedValue(null);
        await expect(page()).rejects.toThrow("REDIRECT /signout");
    });

    it.each([
        ["profil", () => UserPage(props()), "/profile"],
        ["piny", () => UserPinsPage(props()), "/profile/pins"],
        ["obserwujący", () => UserFollowersPage(props()), "/profile/followers"],
        ["obserwowani", () => UserFollowingPage(props()), "/profile/following"],
    ])("/u/ja (%s) przekierowuje na własną stronę", async (_name, page, url) => {
        vi.mocked(getPublicProfile).mockResolvedValue({ ...ola, isMe: true });
        await expect(page()).rejects.toThrow(`REDIRECT ${url}`);
    });

    it("nieistniejący użytkownik daje 404", async () => {
        vi.mocked(getPublicProfile).mockResolvedValue(null);
        await expect(UserPage(props("nikt"))).rejects.toThrow("NOT_FOUND");
    });
});

describe("strony aplikacji", () => {
    it("layout pokazuje menu z liczbą powiadomień", async () => {
        await show(AppLayout({ children: <p>treść</p> }));
        expect(screen.getByRole("main")).toHaveTextContent("treść");
        expect(screen.getByRole("link", { name: /Notifications.*2 unread/ })).toBeInTheDocument();
    });

    it("mapa używa ostatniej pozycji, a feed czeka na dokładną", async () => {
        const { unmount } = await show(<MapPage />);
        expect(screen.getByText("mapa")).toBeInTheDocument();
        unmount();
        await show(<DiscoverPage />);
        expect(screen.getByText("Finding your location…")).toBeInTheDocument();
    });

    it.each([
        [{ lat: "50", lng: "20" }, "50.00000, 20.00000"],
        [{ lat: "999", lng: "20" }, "53.13250, 23.16880"],
        [{}, "53.13250, 23.16880"],
    ] as [Record<string, string>, string][])("dodawanie pina %o zaczyna od %s", async (search, position) => {
        await show(DropPage(props("", search)));
        expect(screen.getByText(new RegExp(position))).toBeInTheDocument();
    });

    it("powiadomienia", async () => {
        vi.mocked(getNotificationsPage).mockResolvedValue({ notifications: [], nextCursor: null });
        await show(AppLayout({ children: await NotificationsPage() }));
        expect(screen.getByText("Your inbox is empty!")).toBeInTheDocument();
    });
});

describe("mój profil", () => {
    it("podgląd z akcjami", async () => {
        await show(ProfilePage());
        expect(screen.getByRole("link", { name: "edit profile" })).toHaveAttribute("href", "/profile/edit");
        await userEvent.click(screen.getByRole("button", { name: "More options" }));
        expect(screen.getByRole("link", { name: "Log out" })).toHaveAttribute("href", "/signout");
        expect(screen.getByText("Song 1")).toBeInTheDocument();
        expect(getProfilePins).toHaveBeenCalledWith("me", { sort: "newest", offset: 0, limit: 4 });
    });

    it("bez pinów zachęca do dodania pierwszego", async () => {
        vi.mocked(getProfilePins).mockResolvedValue(null);
        await show(ProfilePage());
        expect(screen.getByRole("link", { name: "Drop your first one on the map" })).toBeInTheDocument();
    });

    it("edycja zamienia puste pola na pusty tekst", async () => {
        await show(EditPage());
        expect(screen.getByLabelText("Username")).toHaveValue("jan");
        expect(screen.getByLabelText("Bio")).toHaveValue("");
    });

    it.each([[{ sort: "likes" }, "likes"], [{ sort: "zle" }, "newest"]])("piny: %o sortuje po %s", async (search, sort) => {
        await show(MyPinsPage(props("", search)));
        expect(getProfilePins).toHaveBeenCalledWith("me", { sort, offset: 0, limit: 20 });
        expect(screen.getByRole("heading", { name: "jan's pins" })).toBeInTheDocument();
    });

    it("kontakty i szukanie ludzi", async () => {
        await show(MyConnectionsLayout({ children: <p>lista</p> }));
        expect(screen.getByRole("link", { name: "Find people" })).toHaveAttribute("href", "/profile/find");
        await show(<FindPage />);
        expect(screen.getByRole("searchbox")).toBeInTheDocument();
    });
});

describe("listy obserwujących", () => {
    // Komponent async w środku strony: zwrócony element ma jego funkcję w "type" i propsy w "props"
    async function connections(page: ReactNode | Promise<ReactNode>) {
        const { type, props } = (await page) as { type: (p: object) => Promise<ReactNode>; props: object };
        return show(type(props));
    }
    const tab = () => screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true");

    it.each([
        ["moi obserwujący", () => MyFollowersPage(), "followers", "me", "Nobody follows you yet."],
        ["moi obserwowani", () => MyFollowingPage(), "following", "me", "You're not following anyone yet."],
        ["obserwujący Oli", () => UserFollowersPage(props()), "followers", "u1", "No followers yet."],
        ["obserwowani Oli", () => UserFollowingPage(props()), "following", "u1", "Not following anyone yet."],
    ])("%s", async (_name, page, active, id, empty) => {
        await connections(page());
        expect(tab()).toHaveTextContent(active);
        expect(getFollowList).toHaveBeenCalledWith(id, "followers");
        expect(getFollowList).toHaveBeenCalledWith(id, "following");
        expect(screen.getByText(empty)).toBeInTheDocument();
    });

    it("osoba na obu listach ma jeden wspólny stan przycisku", async () => {
        vi.mocked(getFollowList).mockResolvedValue([{
            id: "x", username: "ewa", displayName: null, avatarUrl: null, isMe: false, followedByMe: true, followsMe: true,
        }]);
        await connections(MyFollowersPage());
        expect(document.querySelectorAll('[data-state="friends"]')).toHaveLength(2);
    });
});

describe("cudzy profil", () => {
    it("pokazuje przycisk obserwowania i odznakę", async () => {
        await show(UserPage(props()));
        expect(screen.getByRole("button", { name: "Follow ola" })).toBeInTheDocument();
        expect(screen.getByText("follows you")).toBeInTheDocument();
    });

    it("znajomy nie ma odznaki, a brak pinów ma własny tekst", async () => {
        vi.mocked(getPublicProfile).mockResolvedValue({ ...ola, followedByMe: true });
        vi.mocked(getProfilePins).mockResolvedValue(null);
        await show(UserPage(props()));
        expect(screen.queryByText("follows you")).not.toBeInTheDocument();
        expect(screen.getByText("ola hasn't dropped any pins you can see yet.")).toBeInTheDocument();
    });

    it("piny, nagłówek kontaktów i strona 404", async () => {
        await show(UserPinsPage(props("ola", { sort: "oldest" })));
        expect(getProfilePins).toHaveBeenCalledWith("u1", { sort: "oldest", offset: 0, limit: 20 });
        await show(UserConnectionsLayout({ children: null, params: Promise.resolve({ username: "ola" }) }));
        expect(screen.getByRole("heading", { name: "ola" })).toBeInTheDocument();
        await show(<UserNotFound />);
        expect(screen.getByText("This user doesn't exist")).toBeInTheDocument();
    });
});

describe("strony publiczne", () => {
    it("start, logowanie, rejestracja i zapomniane hasło", async () => {
        await show(<AuthLayout><AuthPage /></AuthLayout>);
        expect(screen.getByRole("link", { name: "sign in" })).toHaveAttribute("href", "/auth/login");
        await show(<LoginPage />);
        expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
        await show(<RegisterPage />);
        expect(screen.getByRole("heading", { name: "Sign up" })).toBeInTheDocument();
        await show(<ForgotPage />);
        expect(screen.getAllByRole("link", { name: /Back/ }).at(-1)).toHaveAttribute("href", "/auth");
    });

    it("główny layout ustawia język, a manifest wskazuje ikony", () => {
        // <html> nie może trafić do <div>, w którym renderuje render(), więc sprawdzamy sam HTML
        const html = renderToStaticMarkup(RootLayout({ children: <p>treść</p> } as never));
        expect(html).toMatch(/^<html lang="en".*<p>treść<\/p>/);
        expect(manifest().icons).toHaveLength(3);
    });
});
