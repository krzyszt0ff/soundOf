import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchComments, postComment, deleteComment } from "@/src/api/comments";
import { dismissPin, fetchFeed, markPinsSeen } from "@/src/api/feed";
import { reportPin } from "@/src/api/pins";
import { FeedView } from "@/src/components/organisms/FeedView/FeedView";
import type { GeoState } from "@/src/hooks/useGeolocation";
import { FakeAudio, FakeIntersectionObserver, installBrowserFakes, setVisibility } from "./helpers/browser";
import { feedPin } from "./helpers/data";

const { state } = vi.hoisted(() => ({ state: { geo: null as unknown } }));
vi.mock("@/src/hooks/useGeolocation", () => ({ useGeolocation: () => state.geo }));
vi.mock("@/src/api/feed", () => ({ fetchFeed: vi.fn(), markPinsSeen: vi.fn(), dismissPin: vi.fn() }));
vi.mock("@/src/api/comments", () => ({ fetchComments: vi.fn(), postComment: vi.fn(), deleteComment: vi.fn() }));
vi.mock("@/src/api/pins", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/src/api/pins")>()), reportPin: vi.fn(), setPinLiked: vi.fn(),
}));

const fetchMock = vi.mocked(fetchFeed);
const geoAt = (lat: number, lng: number): GeoState => ({ status: "ready", position: { lat, lng, accuracy: 5 } });

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
    setVisibility("visible");
    state.geo = geoAt(53, 23);
});

const cards = () => screen.queryAllByRole("article").map((a) => a.querySelector("h2")!.textContent);
const card = (id: string) => within(screen.getByRole("article", { name: `Song ${id}` }));
// Udaje przewinięcie do karty (albo do ostatniego slajdu: "end")
const scrollTo = (id: string, ratio = 1) =>
    FakeIntersectionObserver.show((el) => el.getAttribute("data-slide-id") === id, ratio);

async function setup(ids: string[], nextCursor: string | null = null) {
    fetchMock.mockResolvedValueOnce({ pins: ids.map((id) => feedPin(id)), nextCursor });
    const view = render(<FeedView />);
    await act(async () => {});
    return view;
}

describe("pobieranie feedu", () => {
    it("czeka na lokalizację, a potem trzyma się pierwszej pozycji", async () => {
        state.geo = { status: "locating", lastKnown: null };
        const { rerender } = render(<FeedView />);
        expect(screen.getByText("Finding your location…")).toBeInTheDocument();
        expect(fetchMock).not.toHaveBeenCalled();

        fetchMock.mockResolvedValue({ pins: [feedPin("1")], nextCursor: null });
        state.geo = geoAt(53, 23);
        rerender(<FeedView />);
        await act(async () => {});
        state.geo = geoAt(54, 24); // użytkownik idzie, ale kolejność pinów nie może skakać
        rerender(<FeedView />);
        await act(async () => {});
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(fetchMock.mock.calls[0][0]).toEqual({ lat: 53, lon: 23, includeSeen: false });
    });

    it("dociąga następną stronę przed końcem i pomija powtórki", async () => {
        await setup(["1", "2"], "c2");
        fetchMock.mockResolvedValueOnce({ pins: [feedPin("2"), feedPin("3")], nextCursor: null });
        await scrollTo("1");
        expect(fetchMock.mock.lastCall![0]).toEqual({ cursor: "c2" });
        expect(cards()).toEqual(["Song 1", "Song 2", "Song 3"]);
        await scrollTo("3");
        expect(fetchMock).toHaveBeenCalledTimes(2); // koniec, nie ma o co pytać
    });

    it("po błędzie pozwala spróbować ponownie", async () => {
        fetchMock.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ pins: [feedPin("1")], nextCursor: null });
        render(<FeedView />);
        await userEvent.click(await screen.findByRole("button", { name: "try again" }));
        await waitFor(() => expect(cards()).toEqual(["Song 1"]));
    });

    it("gdy nie ma nowych, proponuje obejrzane", async () => {
        await setup([]);
        expect(screen.getByText("No new pins around you.")).toBeInTheDocument();
        fetchMock.mockResolvedValueOnce({ pins: [feedPin("1")], nextCursor: null });
        await userEvent.click(screen.getByRole("button", { name: "show seen pins again" }));
        expect(fetchMock.mock.lastCall![0]).toMatchObject({ includeSeen: true });
        await waitFor(() => expect(screen.getByText("That's every pin around you.")).toBeInTheDocument());
    });
});

describe("karta", () => {
    it("pokazuje dane pina", async () => {
        fetchMock.mockResolvedValueOnce({
            pins: [feedPin("1", { description: "opis", track: { ...feedPin("1").track, coverUrl: "https://c/1000x1000-0.jpg" } })],
            nextCursor: null,
        });
        const { container } = render(<FeedView />);
        await act(async () => {});
        expect(card("1").getByText("A, B")).toBeInTheDocument();
        expect(card("1").getByText("opis")).toBeInTheDocument();
        expect(card("1").getByText("1.5 km")).toBeInTheDocument();
        expect(card("1").getByRole("link", { name: /ola/ })).toHaveAttribute("href", "/u/ola");
        expect(container.querySelector("img")).toHaveAttribute("src", "https://c/500x500-0.jpg");
    });
});

describe("odtwarzanie", () => {
    const play = (id: string, name: RegExp) => userEvent.click(card(id).getByRole("button", { name }));

    it("dźwięk rusza dopiero po kliknięciu, a potem podąża za kartą", async () => {
        await setup(["1", "2"]);
        await scrollTo("2");
        await scrollTo("1");
        expect(FakeAudio.last.play).not.toHaveBeenCalled(); // przeglądarki blokują dźwięk bez kliknięcia

        await play("1", /start autoplay/);
        FakeAudio.last.emit("playing");
        expect(card("1").getByRole("button", { name: "Pause preview" })).toBeInTheDocument();
        FakeAudio.last.play.mockClear();
        await scrollTo("2");
        expect(FakeAudio.last.play).toHaveBeenCalled();
        await scrollTo("2", 0.3); // mniej niż 60% karty to za mało
        await scrollTo("end");
        expect(FakeAudio.last.paused).toBe(true);
    });

    it("pauza, wznowienie i ponowienie po błędzie", async () => {
        await setup(["1"]);
        await play("1", /start autoplay/);
        FakeAudio.last.emit("playing");
        await play("1", /Pause/);
        expect(FakeAudio.last.paused).toBe(true);
        await play("1", /Play preview/);
        expect(FakeAudio.last.paused).toBe(false);

        FakeAudio.last.paused = true;
        FakeAudio.last.emit("error");
        FakeAudio.last.src = "";
        await play("1", /tap to retry/);
        expect(FakeAudio.last.src).toContain("/42/"); // pobiera świeży adres
        FakeAudio.last.emit("waiting");
        expect(card("1").getByRole("button", { name: "Loading preview…" })).toBeInTheDocument();
    });

    it("gdy przeglądarka zabroni dźwięku, wraca do 'tap to listen'", async () => {
        await setup(["1"]);
        FakeAudio.last.play.mockRejectedValue(new DOMException("", "NotAllowedError"));
        await play("1", /start autoplay/);
        await waitFor(() => expect(card("1").getByText("tap to listen")).toBeInTheDocument());
    });

    it("milknie w tle i wraca, ale tylko jeśli grało", async () => {
        await setup(["1"]);
        await play("1", /start autoplay/);
        setVisibility("hidden");
        expect(FakeAudio.last.paused).toBe(true);
        setVisibility("visible");
        expect(FakeAudio.last.paused).toBe(false);

        FakeAudio.last.pause();
        setVisibility("hidden");
        setVisibility("visible");
        expect(FakeAudio.last.paused).toBe(true);
    });
});

describe("oznaczanie jako obejrzane", () => {
    it("po sekundzie na ekranie, wysyłane paczkami co 5 s i przy wyjściu", async () => {
        vi.useFakeTimers();
        const { unmount } = await setup(["1", "2", "3"]);
        await scrollTo("1");
        act(() => vi.advanceTimersByTime(500));
        await scrollTo("2"); // karta 1 mignęła, więc się nie liczy
        act(() => vi.advanceTimersByTime(1000));
        expect(markPinsSeen).not.toHaveBeenCalled();
        act(() => vi.advanceTimersByTime(3500));
        expect(markPinsSeen).toHaveBeenCalledWith(["2"]);

        await scrollTo("3");
        act(() => vi.advanceTimersByTime(1000));
        setVisibility("hidden");
        expect(markPinsSeen).toHaveBeenLastCalledWith(["3"]);
        unmount();
        expect(markPinsSeen).toHaveBeenCalledTimes(2); // pusta kolejka, nic do wysłania
    });
});

describe("panel komentarzy", () => {
    const comment = (id: string) => ({
        id, text: `tekst ${id}`, publishedAt: "2026-01-01T00:00:00Z", canDelete: true,
        author: { username: "jan", displayName: null, avatarUrl: null },
    });

    it("dodawanie i usuwanie zmienia licznik na karcie", async () => {
        vi.mocked(fetchComments).mockResolvedValue([comment("1")]);
        vi.mocked(postComment).mockResolvedValue({ ok: true, comment: comment("2") });
        vi.mocked(deleteComment).mockResolvedValue(true);
        await setup(["1"]);
        const count = () => card("1").getByRole("button", { name: /Comments/ });
        expect(count()).toHaveTextContent("2");
        await userEvent.click(count());

        const dialog = within(screen.getByRole("dialog", { name: "Comments" }));
        await userEvent.type(dialog.getByLabelText("Write a comment"), "hej{Enter}");
        await waitFor(() => expect(dialog.getByText("tekst 2")).toBeInTheDocument());
        expect(count()).toHaveTextContent("3");
        await userEvent.click(dialog.getAllByRole("button", { name: "Delete comment" })[0]);
        await waitFor(() => expect(dialog.queryByText("tekst 1")).not.toBeInTheDocument());
        expect(count()).toHaveTextContent("2");
    });

    it("nieudane dodanie nie zmienia licznika, a błąd pobierania jest widoczny", async () => {
        vi.mocked(fetchComments).mockRejectedValue(new Error());
        vi.mocked(postComment).mockResolvedValue({ ok: false, error: "Pin not found" });
        await setup(["1"]);
        await userEvent.click(card("1").getByRole("button", { name: /Comments/ }));
        const dialog = within(screen.getByRole("dialog"));
        await waitFor(() => expect(dialog.getByText("Couldn't load comments.")).toBeInTheDocument());
        await userEvent.type(dialog.getByLabelText("Write a comment"), "hej{Enter}");
        await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Pin not found"));
        expect(card("1").getByRole("button", { name: /Comments/ })).toHaveTextContent("2");
    });
});

describe("menu karty", () => {
    async function openOptions() {
        await setup(["1", "2"]);
        await userEvent.click(card("1").getByRole("button", { name: "More options" }));
        return within(screen.getByRole("dialog", { name: "Pin options" }));
    }

    it("linki do pina, profilu i serwisów muzycznych", async () => {
        const dialog = await openOptions();
        expect(dialog.getByRole("link", { name: "View pin" })).toHaveAttribute("href", "/?pin=1&lat=53.00000&lng=23.00000");
        expect(dialog.getByRole("link", { name: "View profile" })).toHaveAttribute("href", "/u/ola");
        await userEvent.click(dialog.getByRole("button", { name: "Find on streaming" }));
        expect(dialog.getAllByRole("link")).toHaveLength(3);
        await userEvent.click(dialog.getByRole("button", { name: "back" }));
        expect(dialog.getByRole("button", { name: "Report" })).toBeInTheDocument();
    });

    it("'Not interested' usuwa kartę i zamyka menu", async () => {
        const dialog = await openOptions();
        await userEvent.click(dialog.getByRole("button", { name: "Not interested" }));
        expect(dismissPin).toHaveBeenCalledWith("1");
        expect(cards()).toEqual(["Song 2"]);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("zgłoszenie usuwa kartę i dziękuje", async () => {
        vi.mocked(reportPin).mockResolvedValue(true);
        const dialog = await openOptions();
        await userEvent.click(dialog.getByRole("button", { name: "Report" }));
        await userEvent.click(dialog.getByRole("radio", { name: "Something else" }));
        await userEvent.click(dialog.getByRole("button", { name: "report" }));
        await waitFor(() => expect(cards()).toEqual(["Song 2"]));
        expect(dialog.getByText(/Thanks for letting us know/)).toBeInTheDocument();
        await userEvent.click(dialog.getByRole("button", { name: "done" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("kliknięcie w tło zamyka panel, a w środek nie", async () => {
        await openOptions();
        const dialog = screen.getByRole("dialog");
        fireEvent.click(dialog.firstElementChild!);
        expect(dialog).toHaveAttribute("open");
        fireEvent.click(dialog);
        expect(dialog).not.toHaveAttribute("open");
    });
});
