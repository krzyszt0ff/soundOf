import { act, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchProfilePins } from "@/src/api/profile";
import { PinCard } from "@/src/components/molecules/PinCard/PinCard";
import { PinSortMenu } from "@/src/components/molecules/PinSortMenu/PinSortMenu";
import { ShareButton } from "@/src/components/molecules/ShareButton/ShareButton";
import { FollowList } from "@/src/components/organisms/FollowList/FollowList";
import { LocationGate } from "@/src/components/organisms/LocationGate/LocationGate";
import { PinFeed } from "@/src/components/organisms/PinFeed/PinFeed";
import { ProfileView } from "@/src/components/organisms/ProfileView/ProfileView";
import { SwipeTabs } from "@/src/components/organisms/SwipeTabs/SwipeTabs";
import { OverscrollLock } from "@/src/components/providers/OverscrollLock";
import type { GeoState } from "@/src/hooks/useGeolocation";
import { copyText } from "@/src/utils/clipboard";
import { FakeIntersectionObserver, installBrowserFakes } from "./helpers/browser";
import { pinSummary } from "./helpers/data";

const { router, geo } = vi.hoisted(() => ({
    router: { replace: vi.fn() },
    geo: { state: null as unknown, retry: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useRouter: () => router, usePathname: () => "/profile/pins" }));
vi.mock("@/src/hooks/useGeolocation", () => ({ useGeolocation: () => geo.state, retryGeolocation: geo.retry }));
vi.mock("@/src/api/profile", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/src/api/profile")>()), fetchProfilePins: vi.fn(),
}));

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
});

describe("PinCard", () => {
    it("prowadzi do pina i skraca liczby", () => {
        const { container } = render(<PinCard pin={pinSummary("1", { coverUrl: "https://c/1000x1000-0.jpg" })} />);
        const link = screen.getByRole("link");
        expect(link).toHaveAttribute("href", "/?pin=1&lat=53.00000&lng=23.00000");
        expect(link).toHaveTextContent(/Song 1A, B05\/03\/2026 1.2K likes 2 comments/);
        expect(container.querySelector("img")).toHaveAttribute("src", "https://c/128x128-0.jpg");
    });
});

describe("PinSortMenu", () => {
    it("zapisuje sortowanie w adresie, a domyślne z niego usuwa", async () => {
        render(<PinSortMenu sort="likes" />);
        const open = () => userEvent.click(screen.getByRole("button", { name: "Sort pins: Most liked" }));
        await open();
        expect(screen.getByRole("button", { name: "Most liked" })).toHaveAttribute("aria-current", "true");
        await userEvent.click(screen.getByRole("button", { name: "Most commented" }));
        expect(router.replace).toHaveBeenLastCalledWith("/profile/pins?sort=comments", { scroll: false });
        expect(screen.queryByRole("button", { name: "Most commented" })).not.toBeInTheDocument(); // menu się zamknęło
        await open();
        await userEvent.click(screen.getByRole("button", { name: "Newest first" }));
        expect(router.replace).toHaveBeenLastCalledWith("/profile/pins", { scroll: false });
    });
});

describe("kopiowanie linku", () => {
    const writeText = vi.fn();
    beforeEach(() => {
        Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
        document.execCommand = vi.fn(() => true);
    });

    it("ShareButton kopiuje pełny adres i potwierdza przez 2 sekundy", async () => {
        vi.useFakeTimers();
        render(<ShareButton path="/u/ola" />);
        await act(async () => fireEvent.click(screen.getByRole("button", { name: "Copy link" })));
        expect(writeText).toHaveBeenCalledWith("http://localhost:3000/u/ola");
        expect(screen.getByText("Link copied")).toBeInTheDocument();
        act(() => vi.advanceTimersByTime(2000));
        expect(screen.queryByText("Link copied")).not.toBeInTheDocument();
    });

    it("copyText używa starej metody, gdy nowa zawiedzie", async () => {
        writeText.mockRejectedValue(new Error("denied"));
        expect(await copyText("abc")).toBe(true);
        expect(document.execCommand).toHaveBeenCalledWith("copy");
        expect(document.querySelector("textarea")).toBeNull(); // pole pomocnicze znika
    });

    it("bez potwierdzenia, gdy obie metody zawiodą", async () => {
        writeText.mockRejectedValue(new Error());
        document.execCommand = vi.fn(() => false);
        render(<ShareButton path="/u/ola" />);
        await act(async () => fireEvent.click(screen.getByRole("button")));
        expect(screen.queryByText("Link copied")).not.toBeInTheDocument();
    });
});

describe("PinFeed", () => {
    const setup = (initialPage: { pins: ReturnType<typeof pinSummary>[]; hasMore: boolean } | null) =>
        render(<PinFeed profileId="me" sort="likes" pageSize={2} initialPage={initialPage} emptyText="Pusto" />);

    it("dociąga strony aż do końca, bez powtórek", async () => {
        vi.mocked(fetchProfilePins).mockResolvedValue({ pins: [pinSummary("2"), pinSummary("3")], hasMore: false });
        setup({ pins: [pinSummary("1"), pinSummary("2")], hasMore: true });
        await FakeIntersectionObserver.show();
        expect(fetchProfilePins).toHaveBeenCalledWith("me", { sort: "likes", offset: 2, limit: 2 });
        expect(screen.getAllByRole("link")).toHaveLength(3);
        expect(screen.getByText("That's all of them.")).toBeInTheDocument();
    });

    it("pusty profil", () => {
        setup({ pins: [], hasMore: false });
        expect(screen.getByText("Pusto")).toBeInTheDocument();
    });

    it("po błędzie pozwala spróbować ponownie", async () => {
        vi.mocked(fetchProfilePins).mockRejectedValueOnce(new Error())
            .mockResolvedValueOnce({ pins: [pinSummary("1")], hasMore: false });
        setup(null);
        await userEvent.click(screen.getByRole("button", { name: "try again" }));
        await userEvent.click(await screen.findByRole("button", { name: "try again" }));
        await waitFor(() => expect(screen.getAllByRole("link")).toHaveLength(1));
    });
});

describe("ProfileView", () => {
    const profile = {
        username: "ola", displayName: null, avatarUrl: "a.webp", bio: "bio", followers: 1500, following: 2, pins: 0,
        level: { level: 1, xp: 0, levelStart: 0, nextLevelAt: 50 },
    };
    it("bez nazwy wyświetlanej pokazuje nazwę użytkownika", () => {
        render(<ProfileView profile={profile} pins={[]} basePath="/u/ola" actions={null} emptyPinsText="Brak" />);
        expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("ola");
        expect(screen.getByRole("link", { name: "1.5K followers" })).toHaveAttribute("href", "/u/ola/followers");
        expect(screen.getByText("bio")).toBeInTheDocument();
        expect(screen.getByText("Brak")).toBeInTheDocument();
    });
    it("pokazuje piny", () => {
        render(<ProfileView profile={profile} pins={[pinSummary("1")]} basePath="/u/ola" actions={null} emptyPinsText="Brak" />);
        expect(screen.getByRole("link", { name: /Song 1/ })).toBeInTheDocument();
        expect(screen.queryByText("Brak")).not.toBeInTheDocument();
    });
});

describe("FollowList", () => {
    it("błąd i pusta lista to dwa różne komunikaty", () => {
        const { rerender } = render(<FollowList users={null} emptyText="Nikogo" />);
        expect(screen.getByText("Couldn't load this list.")).toBeInTheDocument();
        rerender(<FollowList users={[]} emptyText="Nikogo" />);
        expect(screen.getByText("Nikogo")).toBeInTheDocument();
    });
});

describe("SwipeTabs", () => {
    beforeEach(() => {
        Object.defineProperty(HTMLElement.prototype, "clientWidth", { value: 400, configurable: true });
        // przewijanie od razu ustawia pozycję i wysyła zdarzenie, jak w przeglądarce
        Element.prototype.scrollTo = function (this: Element, options?: ScrollToOptions | number) {
            this.scrollLeft = (options as ScrollToOptions).left!;
            fireEvent.scroll(this);
        } as typeof Element.prototype.scrollTo;
        render(<SwipeTabs label="Tabs" initialIndex={1} tabs={["a", "b", "c"].map((id) =>
            ({ id, label: id, href: `/${id}`, content: <p>panel {id}</p> }))} />);
    });
    const selected = () => screen.getAllByRole("tab").find((t) => t.getAttribute("aria-selected") === "true");

    it("kliknięcie zmienia zakładkę i adres, a ukryte panele są nieaktywne", async () => {
        expect(selected()).toHaveTextContent("b");
        await userEvent.click(screen.getByRole("tab", { name: "c" }));
        expect(selected()).toHaveTextContent("c");
        expect(window.location.pathname).toBe("/c");
        expect(screen.getByText("panel a").closest("section")).toHaveAttribute("inert");
        expect(screen.getByText("panel c").closest("section")).not.toHaveAttribute("inert");
    });

    it("strzałki, Home i End", () => {
        const press = (key: string) => fireEvent.keyDown(document.activeElement!, { key });
        selected()!.focus();
        press("ArrowRight");
        expect(selected()).toHaveTextContent("c");
        press("ArrowRight"); // z końca na początek
        expect(selected()).toHaveTextContent("a");
        press("ArrowLeft");
        expect(selected()).toHaveTextContent("c");
        press("Home");
        expect(selected()).toHaveTextContent("a");
        press("End");
        press("x");
        expect(selected()).toHaveTextContent("c");
        expect(selected()).toHaveFocus();
    });
});

describe("LocationGate", () => {
    const show = (state: GeoState, allowLastKnown = false) => {
        geo.state = state;
        render(<LocationGate allowLastKnown={allowLastKnown}><p>treść</p></LocationGate>);
    };
    const position = { lat: 1, lng: 2, accuracy: 5 };

    it("wpuszcza ze znaną pozycją", () => {
        show({ status: "ready", position });
        expect(screen.getByText("treść")).toBeInTheDocument();
    });
    it("ostatnia znana pozycja wystarcza tylko, gdy strona na to pozwala", () => {
        show({ status: "locating", lastKnown: position });
        expect(screen.getByRole("status")).toHaveTextContent("Finding your location…");
        show({ status: "locating", lastKnown: position }, true);
        expect(screen.getByText("treść")).toBeInTheDocument();
    });
    it.each([
        [{ status: "denied" }, "Location is blocked", true],
        [{ status: "error" }, "Couldn't find you", true],
        [{ status: "unavailable", reason: "insecure" }, "Secure connection needed", false],
        [{ status: "unavailable", reason: "unsupported" }, "Location not supported", false],
    ] as [GeoState, string, boolean][])("%o", (state, title, canRetry) => {
        show(state);
        expect(screen.getByRole("heading")).toHaveTextContent(title);
        const retry = screen.queryByRole("button", { name: "try again" });
        if (retry) fireEvent.click(retry);
        expect(geo.retry).toHaveBeenCalledTimes(canRetry ? 1 : 0);
    });
});

describe("OverscrollLock (iOS)", () => {
    // Przesuwa palec i mówi, czy komponent zablokował ruch
    function swipe(target: Element, dx: number, dy: number, fingers = 1) {
        fireEvent.touchStart(target, { touches: [{ clientX: 100, clientY: 100 }] });
        const touches = Array.from({ length: fingers }, () => ({ clientX: 100 + dx, clientY: 100 + dy }));
        const move = createEvent.touchMove(target, { touches, cancelable: true });
        fireEvent(target, move);
        return move.defaultPrevented;
    }
    function scroller(scrollTop: number, scrollHeight = 500) {
        const el = document.createElement("div");
        el.style.overflowY = "auto";
        Object.defineProperties(el, { scrollHeight: { value: scrollHeight }, clientHeight: { value: 100 } });
        document.body.append(el);
        el.scrollTop = scrollTop;
        return el;
    }
    beforeEach(() => {
        document.body.innerHTML = "";
        render(<OverscrollLock />);
    });

    it("blokuje pionowy ruch, gdy nic nie może się przewinąć", () => {
        expect(swipe(document.body, 0, 50)).toBe(true);
        expect(swipe(scroller(0, 100), 0, 50)).toBe(true);
    });
    it("przepuszcza ruch w bok, dwa palce i suwak", () => {
        expect(swipe(document.body, 50, 10)).toBe(false);
        expect(swipe(document.body, 0, 50, 2)).toBe(false);
        const range = document.createElement("input");
        range.type = "range";
        document.body.append(range);
        expect(swipe(range, 0, 50)).toBe(false);
    });
    it("na liście blokuje tylko na jej krawędzi", () => {
        const top = scroller(0);
        expect(swipe(top, 0, 50)).toBe(true);    // palec w dół, a lista jest już na górze
        expect(swipe(top, 0, -50)).toBe(false);  // można przewijać w dół
        const bottom = scroller(400);
        expect(swipe(bottom, 0, -50)).toBe(true);
        expect(swipe(bottom, 0, 50)).toBe(false);
    });
    it("po odmontowaniu przestaje działać", () => {
        const { unmount } = render(<OverscrollLock />);
        unmount();
        document.body.innerHTML = "";
        expect(() => swipe(document.body, 0, 50)).not.toThrow();
    });
});
