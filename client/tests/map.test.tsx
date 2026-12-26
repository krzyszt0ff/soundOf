import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPinsInBounds, type MapPinData } from "@/src/api/pins";
import type LocationPickerType from "@/src/components/organisms/Map/LocationPicker";
import { LocateButton } from "@/src/components/organisms/Map/LocateButton";
import type MapViewType from "@/src/components/organisms/Map/MapView";
import type { GeoState } from "@/src/hooks/useGeolocation";

// Leaflet jest prawdziwy, ale jsdom nie rysuje. Sprawdzamy więc logikę (co, gdzie i kiedy),
// a nie wygląd ani przeciąganie. To drugie to zadanie dla testów w przeglądarce (Playwright).
const { state } = vi.hoisted(() => ({
    state: { geo: { status: "error" } as unknown, push: vi.fn() },
}));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: state.push }),
    useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/src/hooks/useGeolocation", () => ({ useGeolocation: () => state.geo }));
vi.mock("@/src/api/pins", () => ({ fetchPinsInBounds: vi.fn() }));
vi.mock("@/src/components/organisms/PinSheet/PinSheet", () => ({
    PinSheet: ({ pinId, onDeleted }: { pinId: string; onDeleted: (id: string) => void }) => (
        <div role="dialog" aria-label={`sheet ${pinId}`}>
            <button onClick={() => onDeleted(pinId)}>delete pin</button>
        </div>
    ),
}));

const pin = (id: string, change: Partial<MapPinData> = {}): MapPinData => ({
    id, lat: 53.1325, lon: 23.1688, trackName: `Song ${id}`, artists: ["A", "B"], coverUrl: null,
    author: { username: "ola", displayName: null }, publishedAt: "2026-03-05T12:00:00Z", hue: 135, ...change,
});

let MapView: typeof MapViewType;
let LocationPicker: typeof LocationPickerType;
let fetchMock: ReturnType<typeof vi.mocked<typeof fetchPinsInBounds>>;

beforeEach(async () => {
    // jsdom nie liczy układu strony, a mapa o rozmiarze 0x0 nie ma granic
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    window.scrollTo = vi.fn(); // jsdom nie ma tej funkcji, a Leaflet jej używa
    window.history.replaceState(null, "", "/");
    state.geo = { status: "error" } satisfies GeoState;
    state.push.mockReset();
    // MapView pamięta wybrany filtr w zmiennej modułu
    vi.resetModules();
    MapView = (await import("@/src/components/organisms/Map/MapView")).default;
    LocationPicker = (await import("@/src/components/organisms/Map/LocationPicker")).default;
    fetchMock = vi.mocked((await import("@/src/api/pins")).fetchPinsInBounds);
    fetchMock.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

// Środek obszaru, o który mapa zapytała serwer
function requestedCenter() {
    const [b] = fetchMock.mock.lastCall!;
    return { lat: (b.minLat + b.maxLat) / 2, lon: (b.minLon + b.maxLon) / 2 };
}

describe("MapView: skąd bierze się środek mapy", () => {
    it.each([
        ["z linku do pina", "/?pin=p1&lat=50&lng=20", { status: "ready", position: { lat: 1, lng: 2, accuracy: 5 } }, 50, 20],
        ["z pozycji użytkownika", "/", { status: "ready", position: { lat: 52, lng: 21, accuracy: 5 } }, 52, 21],
        ["z ostatniej znanej pozycji", "/", { status: "locating", lastKnown: { lat: 51, lng: 19, accuracy: 100 } }, 51, 19],
        ["domyślnie Białystok", "/", { status: "error" }, 53.1325, 23.1688],
        ["domyślnie przy błędnym linku", "/?pin=p1&lat=999&lng=20", { status: "error" }, 53.1325, 23.1688],
    ] as [string, string, GeoState, number, number][])("%s", async (_name, url, geo, lat, lon) => {
        window.history.replaceState(null, "", url);
        state.geo = geo;
        render(<MapView />);
        await waitFor(() => expect(fetchMock).toHaveBeenCalled());
        expect(requestedCenter().lat).toBeCloseTo(lat, 1);
        expect(requestedCenter().lon).toBeCloseTo(lon, 1);
    });
});

describe("MapView: piny", () => {
    it("pokazuje dymek po kliknięciu, a szczegóły zapisuje w adresie", async () => {
        fetchMock.mockResolvedValue([pin("p1")]);
        const { rerender } = render(<MapView />);
        // fireEvent zamiast userEvent: dwa szybkie kliknięcia Leaflet uznałby za podwójne, czyli za przybliżenie mapy
        fireEvent.click(await screen.findByTitle("Song p1 — A, B"));
        expect(screen.getByText("@ola")).toBeInTheDocument();
        expect(screen.getByText("05/03/2026")).toBeInTheDocument();

        fireEvent.click(screen.getByRole("button", { name: "Show details" }));
        expect(window.location.search).toBe("?pin=p1&lat=53.13250&lng=23.16880");

        rerender(<MapView />); // w aplikacji robi to Next.js po zmianie adresu
        expect(screen.getByRole("dialog", { name: "sheet p1" })).toBeInTheDocument();
    });

    it("usunięty pin znika z mapy bez ponownego pobierania", async () => {
        window.history.replaceState(null, "", "/?pin=p1&lat=53.1325&lng=23.1688");
        fetchMock.mockResolvedValue([pin("p1"), pin("p2")]);
        render(<MapView />);
        await screen.findByTitle(/Song p1/);
        await userEvent.click(screen.getByRole("button", { name: "delete pin" }));
        expect(screen.queryByTitle(/Song p1/)).not.toBeInTheDocument();
        expect(screen.getByTitle(/Song p2/)).toBeInTheDocument();
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("zmiana filtra pobiera piny od nowa i przerywa poprzednie zapytanie", async () => {
        const { unmount } = render(<MapView />);
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
        await userEvent.click(screen.getByRole("radio", { name: "My pins" }));
        expect(fetchMock.mock.lastCall![1]).toBe("mine");
        expect(fetchMock.mock.calls[0][2]?.aborted).toBe(true);

        unmount();
        render(<MapView />);
        expect(screen.getByRole("radio", { name: "My pins" })).toBeChecked(); // wybór przetrwał zmianę strony
    });

    it("błąd pobierania nie wywraca mapy", async () => {
        const log = vi.spyOn(console, "error").mockImplementation(() => {});
        fetchMock.mockRejectedValue(new Error("500"));
        render(<MapView />);
        await waitFor(() => expect(log).toHaveBeenCalled());
        expect(screen.getByRole("button", { name: "drop a pin" })).toBeInTheDocument();
    });

    it("'drop a pin' przekazuje środek mapy", async () => {
        render(<MapView />);
        await userEvent.click(screen.getByRole("button", { name: "drop a pin" }));
        expect(state.push).toHaveBeenCalledWith(expect.stringMatching(/^\/drop\?lat=53\.13\d+&lng=23\.16\d+$/));
    });
});

describe("LocationPicker", () => {
    it("od razu zgłasza pozycję startową", async () => {
        const onCenterChange = vi.fn();
        render(<LocationPicker initialCenter={[50, 20]} hue={135} onCenterChange={onCenterChange} />);
        await act(async () => {});
        const [[lat, lng]] = onCenterChange.mock.lastCall!;
        expect(lat).toBeCloseTo(50, 3);
        expect(lng).toBeCloseTo(20, 3);
    });
});

describe("LocateButton", () => {
    it.each([
        [{ status: "ready", position: { lat: 1, lng: 2, accuracy: 5 } }, "Follow my location", true],
        [{ status: "locating", lastKnown: null }, "Finding your location…", false],
        [{ status: "denied" }, "Location access is blocked in your browser settings", false],
        [{ status: "unavailable", reason: "insecure" }, "Location needs a secure (HTTPS) connection", false],
    ] as [GeoState, string, boolean][])("%o", (geo, label, enabled) => {
        render(<LocateButton geo={geo} following={false} onFollow={vi.fn()} />);
        const button = screen.getByRole("button", { name: label });
        if (enabled) expect(button).toBeEnabled();
        else expect(button).toBeDisabled();
    });
});
