import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const geolocation = { watchPosition: vi.fn(), clearWatch: vi.fn() };
let hook: typeof import("@/src/hooks/useGeolocation");
let nextId = 0;

const define = (target: object, key: string, value: unknown) =>
    Object.defineProperty(target, key, { value, configurable: true });

beforeEach(async () => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    geolocation.watchPosition.mockImplementation(() => ++nextId);
    localStorage.clear();
    define(navigator, "geolocation", geolocation);
    define(window, "isSecureContext", true);
    vi.resetModules();
    hook = await import("@/src/hooks/useGeolocation");
});
afterEach(() => {
    for (const key of ["geolocation", "permissions"]) Reflect.deleteProperty(navigator, key);
    Reflect.deleteProperty(window, "isSecureContext");
});

const succeed = () => act(() =>
    geolocation.watchPosition.mock.lastCall![0]({ coords: { latitude: 53, longitude: 23, accuracy: 5 } }));
const fail = (code: number) => act(() => geolocation.watchPosition.mock.lastCall![1]({ code, PERMISSION_DENIED: 1 }));

describe("useGeolocation: oszczędzanie GPS", () => {
    it("wiele komponentów korzysta z jednego śledzenia", () => {
        renderHook(() => hook.useGeolocation());
        renderHook(() => hook.useGeolocation());
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });

    it("wyłącza GPS minutę po zniknięciu ostatniego komponentu", () => {
        const { unmount } = renderHook(() => hook.useGeolocation());
        unmount();
        vi.advanceTimersByTime(59_999);
        expect(geolocation.clearWatch).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(geolocation.clearWatch).toHaveBeenCalledOnce();
    });

    it("szybki powrót nie przerywa śledzenia", () => {
        renderHook(() => hook.useGeolocation()).unmount();
        vi.advanceTimersByTime(30_000);
        renderHook(() => hook.useGeolocation());
        vi.advanceTimersByTime(120_000);
        expect(geolocation.clearWatch).not.toHaveBeenCalled();
        expect(geolocation.watchPosition).toHaveBeenCalledTimes(1);
    });
});

describe("useGeolocation: ponawianie", () => {
    it("retry po błędzie zaczyna od nowa", () => {
        const { result } = renderHook(() => hook.useGeolocation());
        fail(2);
        expect(result.current).toEqual({ status: "error" });
        act(() => hook.retryGeolocation());
        expect(result.current).toEqual({ status: "locating", lastKnown: null });
        succeed();
        expect(result.current.status).toBe("ready");
    });

    it("retry bez obsługi lokalizacji nic nie robi", () => {
        define(window, "isSecureContext", false);
        hook.retryGeolocation();
        expect(geolocation.watchPosition).not.toHaveBeenCalled();
    });

    it("odblokowanie w ustawieniach przeglądarki działa bez odświeżania", async () => {
        const permission = Object.assign(new EventTarget(), { state: "denied" });
        define(navigator, "permissions", { query: vi.fn(async () => permission) });
        const { result } = renderHook(() => hook.useGeolocation());
        await act(async () => fail(1));
        expect(result.current).toEqual({ status: "denied" });

        act(() => { permission.dispatchEvent(new Event("change")); }); // nadal zablokowane
        expect(result.current).toEqual({ status: "denied" });
        permission.state = "granted";
        act(() => { permission.dispatchEvent(new Event("change")); });
        expect(result.current.status).toBe("locating");
    });
});

describe("useGeolocation: awarie przeglądarki", () => {
    it("zablokowana pamięć nie psuje lokalizacji", () => {
        const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("full"); });
        const { result } = renderHook(() => hook.useGeolocation());
        succeed();
        expect(result.current.status).toBe("ready");
        setItem.mockRestore();
    });

    it("stara przeglądarka bez geolokalizacji", () => {
        Reflect.deleteProperty(navigator, "geolocation");
        expect(renderHook(() => hook.useGeolocation()).result.current).toEqual({ status: "unavailable", reason: "unsupported" });
    });
});
