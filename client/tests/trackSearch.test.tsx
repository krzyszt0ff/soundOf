import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchRecentTracks, searchTracks, type TrackResult } from "@/src/api/music";
import { TrackSearch } from "@/src/components/organisms/TrackSearch/TrackSearch";

vi.mock("@/src/api/music", () => ({ searchTracks: vi.fn(), fetchRecentTracks: vi.fn() }));
const searchMock = vi.mocked(searchTracks);
const recentMock = vi.mocked(fetchRecentTracks);

const track = (deezerId: number, title: string): TrackResult => ({
    deezerId, title, artist: "Artist", album: "Album", coverSmall: null, coverMedium: null, durationS: 100,
});
const found = [track(1, "Aerodynamic"), track(2, "Digital Love")];

const onSelect = vi.fn();
const input = () => screen.getByRole("combobox", { name: "song" });
const option = (name: RegExp) => screen.findByRole("option", { name });

beforeEach(() => {
    vi.resetAllMocks();
    Element.prototype.scrollIntoView = vi.fn(); // jsdom nie ma tej funkcji
    recentMock.mockResolvedValue([]);
    searchMock.mockResolvedValue(found);
});

describe("TrackSearch", () => {
    it("wpisanie tekstu pokazuje wyniki, a kliknięcie wybiera utwór", async () => {
        render(<TrackSearch onSelect={onSelect} />);
        await userEvent.type(input(), "daft");
        // findBy czeka, aż element się pojawi (tu: na opóźnienie 350 ms i odpowiedź)
        await userEvent.click(await option(/Digital Love/));
        expect(onSelect).toHaveBeenCalledWith(found[1]);
        expect(searchMock).toHaveBeenCalledTimes(1); // jedno zapytanie, a nie po jednym na literę
    });

    it("obsługuje strzałki i Enter, z przejściem z końca na początek", async () => {
        render(<TrackSearch onSelect={onSelect} />);
        await userEvent.type(input(), "daft{Enter}"); // Enter szuka od razu
        await option(/Aerodynamic/);

        await userEvent.keyboard("{ArrowDown}{ArrowDown}");
        expect(await option(/Digital Love/)).toHaveAttribute("aria-selected", "true");
        // tak czytnik ekranu dowiaduje się, która opcja jest aktywna
        expect(input()).toHaveAttribute("aria-activedescendant", (await option(/Digital Love/)).id);

        await userEvent.keyboard("{ArrowDown}{Enter}");
        expect(onSelect).toHaveBeenCalledWith(found[0]);
    });

    it("Escape zamyka listę", async () => {
        render(<TrackSearch onSelect={onSelect} />);
        await userEvent.type(input(), "daft{Enter}");
        await option(/Aerodynamic/);
        await userEvent.keyboard("{Escape}");
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        expect(input()).toHaveAttribute("aria-expanded", "false");
    });

    it("puste pole podpowiada ostatnie utwory", async () => {
        recentMock.mockResolvedValue([track(9, "Recent Song")]);
        render(<TrackSearch onSelect={onSelect} />);
        await userEvent.click(input());
        await userEvent.click(await option(/Recent Song/));
        expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ deezerId: 9 }));
    });

    it.each([
        ["brak wyników", () => searchMock.mockResolvedValue([]), "No songs found"],
        ["błąd", () => searchMock.mockRejectedValue(new Error("502")), "Couldn't reach the music provider"],
    ])("pokazuje komunikat: %s", async (_name, arrange, message) => {
        arrange();
        render(<TrackSearch onSelect={onSelect} />);
        await userEvent.type(input(), "daft{Enter}");
        // tekst jest dwa razy: widoczny i dla czytników ekranu
        expect(await screen.findAllByText(message)).toHaveLength(2);
    });
});
