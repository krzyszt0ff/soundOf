import { act, fireEvent, render, renderHook, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
    clearNotifications, fetchNotifications, fetchUnreadCount, markNotificationsRead, type ServerNotification,
} from "@/src/api/notifications";
import { AppNav } from "@/src/components/organisms/AppNav/AppNav";
import { NotificationToasts } from "@/src/components/organisms/NotificationToasts/NotificationToasts";
import { NotificationsView } from "@/src/components/organisms/NotificationsView/NotificationsView";
import { NotificationsProvider, useNotifications } from "@/src/components/providers/NotificationsProvider";
import { FakeIntersectionObserver, finish, installBrowserFakes, setVisibility } from "./helpers/browser";
import { notification } from "./helpers/data";

const { nav } = vi.hoisted(() => ({ nav: { pathname: "/" } }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));
vi.mock("@/src/api/notifications", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/src/api/notifications")>()),
    fetchUnreadCount: vi.fn(), markNotificationsRead: vi.fn(), fetchNotifications: vi.fn(), clearNotifications: vi.fn(),
}));

class FakeSocket {
    static all: FakeSocket[] = [];
    static get last() { return FakeSocket.all.at(-1)!; }
    onopen?: () => void;
    onclose?: () => void;
    onmessage?: (event: { data: unknown }) => void;
    close = vi.fn(() => this.onclose?.());
    constructor(public url: string) { FakeSocket.all.push(this); }
}
// Wiadomość "z serwera"
const receive = (message: object) => act(() => FakeSocket.last.onmessage?.({ data: JSON.stringify(message) }));

const fromServer = (id: string): ServerNotification => ({
    id, type: "follow", created_at: "2026-01-01T00:00:00Z", read: false, pin: null, comment: null,
    actor: { id, username: `user_${id}`, display_name: null, avatar_key: null },
});
const receiveNew = (id: string, unread = 1) =>
    receive({ type: "notification:new", notification: fromServer(id), unread });
const receiveXp = (amount: number, leveled_up = false) => receive({
    type: "xp:gained", amount, reason: "pin_drop", leveled_up, level: { xp: 60, level: 2, level_start: 50, next_level_at: 200 },
});

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
    FakeSocket.all = [];
    vi.stubGlobal("WebSocket", FakeSocket);
    nav.pathname = "/";
    setVisibility("visible");
    vi.mocked(fetchUnreadCount).mockResolvedValue(null);
    vi.mocked(markNotificationsRead).mockResolvedValue(true);
});

describe("NotificationsProvider", () => {
    const setup = () => renderHook(() => useNotifications(), {
        wrapper: ({ children }) => <NotificationsProvider initialUnread={2}>{children}</NotificationsProvider>,
    });

    it("zaczyna od liczby z serwera i aktualizuje ją z wiadomości", () => {
        const { result } = setup();
        expect(FakeSocket.last.url).toBe("ws://api.test/ws");
        expect(result.current.unread).toBe(2);
        receive({ type: "notification:sync", unread: 7 });
        expect(result.current.unread).toBe(7);
        receive({ type: "nieznany" });
        expect(result.current.unread).toBe(7);
    });

    it("po połączeniu dopytuje o licznik, bo mógł zmienić się w międzyczasie", async () => {
        vi.mocked(fetchUnreadCount).mockResolvedValue(5);
        const { result } = setup();
        await act(async () => FakeSocket.last.onopen?.());
        expect(result.current.unread).toBe(5);
    });

    it("po zerwaniu łączy się ponownie, czekając coraz dłużej", () => {
        vi.useFakeTimers();
        vi.spyOn(Math, "random").mockReturnValue(1); // losowa część przerwy na maksimum
        setup();
        for (const delay of [1000, 2000, 4000]) {
            const before = FakeSocket.all.length;
            FakeSocket.last.onclose?.();
            vi.advanceTimersByTime(delay - 1);
            expect(FakeSocket.all).toHaveLength(before);
            vi.advanceTimersByTime(1);
            expect(FakeSocket.all).toHaveLength(before + 1);
        }
        vi.mocked(Math.random).mockRestore();
    });

    it("powrót sieci lub karty łączy od razu, ale nie tworzy drugiego połączenia", () => {
        vi.useFakeTimers();
        setup();
        window.dispatchEvent(new Event("online"));
        expect(FakeSocket.all).toHaveLength(1); // połączenie działa, nic do roboty
        FakeSocket.last.onclose?.();
        window.dispatchEvent(new Event("online"));
        expect(FakeSocket.all).toHaveLength(2);
        FakeSocket.last.onclose?.();
        setVisibility("visible");
        expect(FakeSocket.all).toHaveLength(3);
        vi.advanceTimersByTime(60_000); // stare odliczanie zostało skasowane
        expect(FakeSocket.all).toHaveLength(3);
    });

    it("po odmontowaniu zamyka połączenie na dobre", () => {
        vi.useFakeTimers();
        const { unmount } = setup();
        unmount();
        expect(FakeSocket.last.close).toHaveBeenCalled();
        vi.advanceTimersByTime(60_000);
        expect(FakeSocket.all).toHaveLength(1);
    });

    it("hook bez providera rzuca czytelny błąd", () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        expect(() => renderHook(() => useNotifications())).toThrow("must be used inside <NotificationsProvider>");
        log.mockRestore();
    });
});

describe("AppNav", () => {
    const setup = (unread: number, avatarUrl: string | null = null) => render(
        <NotificationsProvider initialUnread={unread}><AppNav user={{ username: "jan", avatarUrl }} /></NotificationsProvider>,
    );

    it("zaznacza bieżącą stronę i pokazuje liczbę nieprzeczytanych", () => {
        const { container } = setup(3, "a.webp");
        expect(screen.getByRole("link", { name: "Map" })).toHaveAttribute("aria-current", "page");
        expect(screen.getByRole("link", { name: /Notifications\s*, 3 unread/ })).not.toHaveAttribute("aria-current");
        expect(container.querySelector("img")).toHaveAttribute("src", "a.webp");
    });

    it("na stronie powiadomień nie pokazuje licznika", () => {
        nav.pathname = "/notifications";
        setup(3);
        expect(screen.getByRole("link", { name: "Notifications" })).toHaveAttribute("aria-current", "page");
    });
});

describe("NotificationToasts", () => {
    const setup = () => render(<NotificationsProvider initialUnread={0}><NotificationToasts /></NotificationsProvider>);
    const titles = () => screen.queryAllByRole("link").map((l) => l.textContent);

    it("pokazuje najwyżej 3, najnowsze na górze, bez powtórek", () => {
        setup();
        for (const id of ["1", "2", "3", "4", "4"]) receiveNew(id);
        expect(titles()).toEqual([4, 3, 2].map((id) => `user_${id} started following you`));
        receive({ type: "notification:removed", ids: ["3"], unread: 1 });
        expect(titles()).toHaveLength(2);
    });

    it("znika po 5 sekundach, ale nie pod kursorem", () => {
        vi.useFakeTimers();
        setup();
        receiveNew("1");
        const toast = screen.getByRole("listitem");
        fireEvent.pointerEnter(toast);
        act(() => vi.advanceTimersByTime(10_000));
        expect(titles()).toHaveLength(1);
        fireEvent.pointerLeave(toast);
        act(() => vi.advanceTimersByTime(5_000));
        expect(titles()).toHaveLength(0);
    });

    it("nie znika, dopóki ma fokus klawiatury", () => {
        vi.useFakeTimers();
        setup();
        receiveNew("1");
        fireEvent.focus(screen.getByRole("link"));
        act(() => vi.advanceTimersByTime(10_000));
        expect(titles()).toHaveLength(1);
        fireEvent.blur(screen.getByRole("link"));
        act(() => vi.advanceTimersByTime(5_000));
        expect(titles()).toHaveLength(0);
    });

    it("kliknięcie oznacza jako przeczytane, a krzyżyk tylko zamyka", () => {
        setup();
        receiveNew("1");
        fireEvent.click(screen.getByRole("button", { name: "Dismiss notification" }));
        expect(titles()).toHaveLength(0);
        expect(markNotificationsRead).not.toHaveBeenCalled();

        receiveNew("2");
        const link = screen.getByRole("link");
        link.addEventListener("click", (e) => e.preventDefault()); // jsdom nie umie zmieniać strony
        fireEvent.click(link);
        expect(markNotificationsRead).toHaveBeenCalledWith(["2"]);
        expect(titles()).toHaveLength(0);
    });

    it("milczy w ukrytej karcie i na stronie powiadomień", () => {
        const view = setup();
        setVisibility("hidden");
        receiveNew("1");
        receiveXp(5);
        expect(screen.queryAllByRole("listitem")).toHaveLength(0);

        setVisibility("visible");
        receiveNew("2");
        nav.pathname = "/notifications";
        view.rerender(<NotificationsProvider initialUnread={0}><NotificationToasts /></NotificationsProvider>);
        expect(titles()).toHaveLength(0); // przejście na stronę powiadomień czyści dymki
        receiveNew("3");
        expect(titles()).toHaveLength(0);
    });

    it("XP: najwyżej 2, z informacją o nowym poziomie, znikają po animacji", () => {
        setup();
        receiveXp(1);
        receiveXp(5);
        receiveXp(50, true);
        const items = screen.getAllByRole("listitem");
        expect(items.map((i) => i.textContent)).toEqual(["+5 XPfor dropping a pin", "+50 XPlevel 2 reached!"]);
        finish(items[0], "Animation");
        expect(screen.getAllByRole("listitem")).toHaveLength(1);
    });
});

describe("NotificationsView", () => {
    const setup = (page: Parameters<typeof NotificationsView>[0]["initialPage"]) => render(
        <NotificationsProvider initialUnread={3}>
            <AppNav user={{ username: "jan", avatarUrl: null }} />
            <NotificationsView initialPage={page} />
        </NotificationsProvider>,
    );
    const page = (ids: string[], nextCursor: string | null = null) =>
        ({ notifications: ids.map((id) => notification(id)), nextCursor });
    // main zawiera też menu, więc szukamy tylko linków do profili
    const items = () => screen.queryAllByRole("link", { name: /started following/ });

    it("otwarcie oznacza wszystko jako przeczytane i zeruje licznik", async () => {
        setup(page(["1"]));
        await act(async () => {});
        expect(markNotificationsRead).toHaveBeenCalledWith();
        expect(screen.getByRole("link", { name: "Notifications" })).toBeInTheDocument(); // bez ", 3 unread"
        expect(items()[0]).toHaveTextContent("New: user_1 started following you");
    });

    it("pusta skrzynka", async () => {
        setup(page([]));
        await act(async () => {});
        expect(screen.getByText("Your inbox is empty!")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Clear all notifications" })).toBeDisabled();
    });

    it("przewinięcie na dół dociąga kolejną stronę bez powtórek", async () => {
        vi.mocked(fetchNotifications).mockResolvedValue(page(["2", "3"]));
        setup(page(["1", "2"], "c2"));
        await FakeIntersectionObserver.show();
        expect(fetchNotifications).toHaveBeenCalledWith("c2");
        expect(items()).toHaveLength(3);
        await FakeIntersectionObserver.show(); // koniec listy, więc nie ma czego pobierać
        expect(fetchNotifications).toHaveBeenCalledTimes(1);
    });

    it("po błędzie pozwala spróbować ponownie", async () => {
        vi.mocked(fetchNotifications).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(page(["1"]));
        setup(null);
        await userEvent.click(screen.getByRole("button", { name: "try again" }));
        await waitFor(() => expect(screen.getByText("Couldn't load notifications.")).toBeInTheDocument());
        await userEvent.click(screen.getByRole("button", { name: "try again" }));
        await waitFor(() => expect(items()).toHaveLength(1));
    });

    it("nowe powiadomienia wpadają na górę, a cofnięte znikają", async () => {
        setup(page(["1"]));
        await act(async () => {});
        receiveNew("2");
        receiveNew("2");
        expect(items().map((i) => i.getAttribute("href"))).toEqual(["/u/user_2", "/u/user_1"]);
        expect(markNotificationsRead).toHaveBeenCalledWith(["2"]);
        receive({ type: "notification:removed", ids: ["1"], unread: 0 });
        expect(items()).toHaveLength(1);
    });

    it("czyszczenie wymaga potwierdzenia i pokazuje błąd", async () => {
        vi.mocked(clearNotifications).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        setup(page(["1"]));
        await userEvent.click(screen.getByRole("button", { name: "Clear all notifications" }));
        const dialog = within(screen.getByRole("dialog"));
        await userEvent.click(dialog.getByRole("button", { name: "clear all" }));
        await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Couldn't clear"));
        expect(items()).toHaveLength(1);
        await userEvent.click(dialog.getByRole("button", { name: "clear all" }));
        await waitFor(() => expect(items()).toHaveLength(0));
        await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("anulowanie niczego nie usuwa", async () => {
        setup(page(["1"]));
        await userEvent.click(screen.getByRole("button", { name: "Clear all notifications" }));
        await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
        expect(clearNotifications).not.toHaveBeenCalled();
        expect(items()).toHaveLength(1);
    });
});
