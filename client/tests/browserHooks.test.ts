import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAudioPreview } from "@/src/hooks/useAudioPreview";

describe("useAudioPreview", () => {
    // jsdom nie odtwarza dźwięku, więc podstawiamy własny odtwarzacz
    class FakeAudio extends EventTarget {
        src = "";
        preload = "";
        currentTime = 0;
        paused = true;
        play = vi.fn(async () => { this.paused = false; });
        pause = vi.fn(() => { this.paused = true; this.dispatchEvent(new Event("pause")); });
        load = vi.fn();
        removeAttribute = vi.fn();
    }
    let audio: FakeAudio;

    beforeEach(() => {
        vi.stubGlobal("Audio", class extends FakeAudio {
            constructor() {
                super();
                audio = this; // eslint-disable-line @typescript-eslint/no-this-alias
            }
        });
    });

    const emit = (type: string) => act(() => { audio.dispatchEvent(new Event(type)); });

    it("przechodzi przez loading, playing, paused i idle", async () => {
        const { result } = renderHook(() => useAudioPreview(42));
        expect(result.current.status).toBe("idle");

        await act(async () => result.current.toggle());
        expect(result.current.status).toBe("loading");
        expect(audio.src).toContain("/42/");

        emit("playing");
        expect(result.current.status).toBe("playing");
        await act(async () => result.current.toggle());
        expect(result.current.status).toBe("paused");

        emit("ended");
        expect(result.current.status).toBe("idle");
    });

    it("zgłasza błąd odtwarzania", async () => {
        const { result } = renderHook(() => useAudioPreview(42));
        audio.play.mockRejectedValue(new Error("no network"));
        await act(async () => result.current.toggle());
        expect(result.current.status).toBe("error");
    });

    it("bez deezerId nic nie robi", async () => {
        const { result } = renderHook(() => useAudioPreview(null));
        await act(async () => result.current.toggle());
        expect(audio.play).not.toHaveBeenCalled();
    });

    it("zatrzymuje dźwięk po zniknięciu komponentu", () => {
        const { unmount } = renderHook(() => useAudioPreview(42));
        unmount();
        expect(audio.pause).toHaveBeenCalled();
    });
});

describe("useGeolocation", () => {
    const STORAGE_KEY = "soundof:last-position";
    const geolocation = { watchPosition: vi.fn(), clearWatch: vi.fn() };
    let useGeolocation: typeof import("@/src/hooks/useGeolocation").useGeolocation;

    beforeEach(async () => {
        vi.resetAllMocks();
        geolocation.watchPosition.mockReturnValue(1);
        localStorage.clear();
        Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
        Object.defineProperty(window, "isSecureContext", { value: true, configurable: true });
        // Hook trzyma pozycję w zmiennych modułu. Świeży import oddziela testy od siebie.
        vi.resetModules();
        ({ useGeolocation } = await import("@/src/hooks/useGeolocation"));
    });
    afterEach(() => {
        Reflect.deleteProperty(navigator, "geolocation");
        Reflect.deleteProperty(window, "isSecureContext");
    });

    // Wywołuje funkcje, które hook przekazał przeglądarce
    const succeed = (latitude: number, longitude: number) => act(() =>
        geolocation.watchPosition.mock.calls[0][0]({ coords: { latitude, longitude, accuracy: 5 } }));
    const fail = (code: number) => act(() =>
        geolocation.watchPosition.mock.calls[0][1]({ code, PERMISSION_DENIED: 1 }));

    it("podaje dokładną pozycję, ale zapamiętuje zaokrągloną", () => {
        const { result } = renderHook(() => useGeolocation());
        expect(result.current).toEqual({ status: "locating", lastKnown: null });

        succeed(53.132499, 23.168812);
        expect(result.current).toEqual({ status: "ready", position: { lat: 53.132499, lng: 23.168812, accuracy: 5 } });
        // prywatność: na dysku ląduje tylko okolica, do około 100 m
        expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toEqual({ lat: 53.132, lng: 23.169, accuracy: 100 });
    });

    it("startuje od ostatniej zapamiętanej pozycji", () => {
        const saved = { lat: 1, lng: 2, accuracy: 100 };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
        expect(renderHook(() => useGeolocation()).result.current).toEqual({ status: "locating", lastKnown: saved });
    });

    it.each(["{zepsuty", '{"lat":"1"}'])("ignoruje uszkodzony zapis: %s", (raw) => {
        localStorage.setItem(STORAGE_KEY, raw);
        expect(renderHook(() => useGeolocation()).result.current).toEqual({ status: "locating", lastKnown: null });
    });

    it("odmowa kończy śledzenie", () => {
        const { result } = renderHook(() => useGeolocation());
        fail(1);
        expect(result.current).toEqual({ status: "denied" });
        expect(geolocation.clearWatch).toHaveBeenCalledWith(1);
    });

    it("chwilowa utrata sygnału nie kasuje znanej pozycji", () => {
        const { result } = renderHook(() => useGeolocation());
        succeed(53, 23);
        fail(3);
        expect(result.current.status).toBe("ready");
    });

    it("bez HTTPS zgłasza unavailable", () => {
        Object.defineProperty(window, "isSecureContext", { value: false, configurable: true });
        expect(renderHook(() => useGeolocation()).result.current).toEqual({ status: "unavailable", reason: "insecure" });
    });
});
