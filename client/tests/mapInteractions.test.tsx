import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import L from "leaflet";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchPinsInBounds, type MapPinData } from "@/src/api/pins";
import LocationPicker from "@/src/components/organisms/Map/LocationPicker";
import MapView from "@/src/components/organisms/Map/MapView";
import type { GeoState } from "@/src/hooks/useGeolocation";
import { installBrowserFakes } from "./helpers/browser";

const { state } = vi.hoisted(() => ({ state: { geo: { status: "error" } as unknown } }));
vi.mock("next/navigation", () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/src/hooks/useGeolocation", () => ({ useGeolocation: () => state.geo }));
vi.mock("@/src/api/pins", () => ({ fetchPinsInBounds: vi.fn() }));
vi.mock("@/src/components/organisms/PinSheet/PinSheet", () => ({
    PinSheet: ({ pinId, closing, onClose, onExited, onHeightChange }: {
        pinId: string; closing: boolean; onClose: () => void; onExited: () => void; onHeightChange: (h: number) => void;
    }) => (
        <div role="dialog" aria-label={`sheet ${pinId}`} data-closing={closing}>
            <button onClick={onClose}>close</button>
            <button onClick={onExited}>exited</button>
            <button onClick={() => onHeightChange(300)}>resize</button>
            <button onClick={() => onHeightChange(400)}>grow</button>
        </div>
    ),
}));

const fetchMock = vi.mocked(fetchPinsInBounds);
const pin = (id: string, lat = 53.1325): MapPinData => ({
    id, lat, lon: 23.1688, trackName: `Song ${id}`, artists: ["A"], coverUrl: "c.jpg",
    author: { username: "ola", displayName: null }, publishedAt: "2026-03-05T12:00:00Z", hue: 135,
});
const ready = (lat: number, lng: number): GeoState => ({ status: "ready", position: { lat, lng, accuracy: 5 } });

let map: L.Map; // prawdziwa mapa Leaflet stworzona przez komponent

beforeEach(() => {
    installBrowserFakes();
    window.scrollTo = vi.fn();
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600);
    // koło dokładności rysowane jest na <canvas>, którego jsdom nie obsługuje
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
        new Proxy({}, { get: () => vi.fn(), set: () => true }) as never,
    );
    L.Map.addInitHook(function (this: L.Map) { map = this; }); // eslint-disable-line @typescript-eslint/no-this-alias
    window.history.replaceState(null, "", "/");
    state.geo = { status: "error" };
    fetchMock.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

async function setup() {
    const view = render(<MapView />);
    await act(async () => {});
    return view;
}
const moveTo = (lat: number, lng: number, zoom = 13) =>
    act(async () => { map.setView([lat, lng], zoom, { animate: false }); });

describe("pobieranie pinów przy przesuwaniu mapy", () => {
    it("pyta ponownie dopiero po wyjściu poza pobrany obszar", async () => {
        await setup();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await moveTo(53.133, 23.169); // drobny ruch mieści się w zapasie
        expect(fetchMock).toHaveBeenCalledTimes(1);
        await moveTo(52, 21);
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(fetchMock.mock.calls[0][2]?.aborted).toBe(true);
    });

    it("przy dużym oddaleniu nie pobiera całego kraju", async () => {
        await setup();
        await moveTo(52, 21, 6);
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it("granice nie wychodzą poza zakres, który przyjmuje serwer", async () => {
        await setup();
        await moveTo(85, 179.99, 10);
        const [bounds] = fetchMock.mock.lastCall!;
        expect(bounds.maxLon).toBeLessThanOrEqual(180);
        expect(bounds.maxLat).toBeLessThanOrEqual(90);
    });
});

describe("śledzenie użytkownika", () => {
    it("mapa podąża za użytkownikiem, dopóki jej nie przeciągnie", async () => {
        state.geo = ready(52, 21);
        const { rerender } = await setup();
        const pan = vi.spyOn(map, "panTo");
        const locate = () => screen.getByRole("button", { name: "Follow my location" });
        expect(locate()).toHaveAttribute("aria-pressed", "true");
        state.geo = ready(52.001, 21);
        rerender(<MapView />);
        expect(pan).toHaveBeenCalledWith([52.001, 21]);

        act(() => { map.fire("dragstart"); });
        expect(locate()).toHaveAttribute("aria-pressed", "false");
        pan.mockClear();
        state.geo = ready(52.002, 21);
        rerender(<MapView />);
        expect(pan).not.toHaveBeenCalled();

        await userEvent.click(locate());
        expect(pan).toHaveBeenCalledWith([52.002, 21]);
    });
});

describe("panel pina i adres strony", () => {
    it("?focus otwiera dymek i znika z adresu", async () => {
        window.history.replaceState(null, "", "/?focus=p1&lat=53.1325&lng=23.1688");
        fetchMock.mockResolvedValue([pin("p1")]);
        await setup();
        expect(await screen.findByText("@ola")).toBeInTheDocument();
        expect(window.location.search).toBe("");
        act(() => { map.closePopup(); });
        await waitFor(() => expect(screen.queryByText("@ola")).not.toBeInTheDocument());
    });

    it("zamknięcie panelu z linku czyści adres, a panel znika po animacji", async () => {
        window.history.replaceState(null, "", "/?pin=p1&lat=53.1325&lng=23.1688");
        const { rerender } = await setup();
        await userEvent.click(screen.getByRole("button", { name: "close" }));
        expect(window.location.search).toBe("");
        rerender(<MapView />);
        expect(screen.getByRole("dialog")).toHaveAttribute("data-closing", "true");
        await userEvent.click(screen.getByRole("button", { name: "exited" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("panel otwarty z mapy zamyka się przyciskiem Wstecz, także po przejściu na inny pin", async () => {
        const back = vi.spyOn(window.history, "back").mockImplementation(() => {});
        const push = vi.spyOn(window.history, "pushState");
        fetchMock.mockResolvedValue([pin("p1"), pin("p2", 53.14)]);
        const { rerender } = await setup();
        for (const id of ["p1", "p2"]) {
            fireEvent.click(screen.getByTitle(new RegExp(`Song ${id}`)));
            // poprzedni dymek może jeszcze znikać, więc bierzemy ostatni
            fireEvent.click(screen.getAllByRole("button", { name: "Show details" }).at(-1)!);
            rerender(<MapView />);
            expect(screen.getByRole("dialog", { name: `sheet ${id}` })).toBeInTheDocument();
        }
        expect(push).toHaveBeenCalledTimes(1); // jeden wpis w historii, więc jedno Wstecz wystarczy
        await userEvent.click(screen.getByRole("button", { name: "close" }));
        expect(back).toHaveBeenCalledOnce();
    });

    it("przesuwa pina nad panel, chyba że użytkownik przeciągnął mapę", async () => {
        window.history.replaceState(null, "", "/?pin=p1&lat=53.1325&lng=23.1688");
        await setup();
        const pan = vi.spyOn(map, "panTo");
        await userEvent.click(screen.getByRole("button", { name: "resize" }));
        // środek mapy trafia na południe od pina, czyli pin ląduje w górnej, widocznej części
        expect((pan.mock.lastCall![0] as L.LatLng).lat).toBeLessThan(53.1325);

        pan.mockClear();
        act(() => { map.fire("dragstart"); });
        await userEvent.click(screen.getByRole("button", { name: "grow" }));
        expect(pan).not.toHaveBeenCalled();
    });
});

describe("LocationPicker", () => {
    it("startuje od użytkownika i zgłasza środek po przesunięciu", async () => {
        state.geo = ready(52, 21);
        const onCenterChange = vi.fn();
        render(<LocationPicker initialCenter={[50, 20]} hue={135} onCenterChange={onCenterChange} />);
        expect(onCenterChange.mock.lastCall![0][0]).toBeCloseTo(52, 3);
        await moveTo(51, 19 + 360); // mapa zawinęła się dookoła świata
        const [lat, lng] = onCenterChange.mock.lastCall![0];
        expect(lat).toBeCloseTo(51, 3);
        expect(lng).toBeCloseTo(19, 3);
        act(() => { map.fire("dragstart"); });
        const locate = screen.getByRole("button", { name: "Follow my location" });
        expect(locate).toHaveAttribute("aria-pressed", "false");
        await userEvent.click(locate);
        expect(locate).toHaveAttribute("aria-pressed", "true");
    });
});
