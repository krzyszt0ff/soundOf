import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedSearch } from "@/src/hooks/useDebouncedSearch";

type Search = (query: string, signal: AbortSignal) => Promise<string[]>;

// Hooka nie można wywołać poza komponentem. renderHook tworzy dla niego mały komponent testowy.
function setup(search: Search) {
    return renderHook(({ input }) => useDebouncedSearch(input, search), { initialProps: { input: "" } });
}

// act czeka, aż React przetworzy zmiany stanu wywołane upływem czasu
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
    vi.useFakeTimers();
});

describe("useDebouncedSearch", () => {
    it("szuka dopiero 350 ms po ostatnim znaku", async () => {
        const search = vi.fn<Search>().mockResolvedValue(["Daft Punk"]);
        const { result, rerender } = setup(search);

        rerender({ input: "da" });
        await wait(300);
        rerender({ input: "daft" });
        await wait(349);
        expect(search).not.toHaveBeenCalled();
        expect(result.current.status).toBe("loading");

        await wait(1);
        expect(search).toHaveBeenCalledTimes(1);
        expect(search).toHaveBeenCalledWith("daft", expect.any(AbortSignal));
        expect(result.current).toMatchObject({ status: "done", results: ["Daft Punk"] });
    });

    it("ignoruje zapytania krótsze niż 2 znaki", async () => {
        const search = vi.fn<Search>();
        const { result, rerender } = setup(search);
        rerender({ input: " a " });
        await wait(1000);
        expect(search).not.toHaveBeenCalled();
        expect(result.current.status).toBe("idle");
    });

    it("zgłasza błąd wyszukiwania", async () => {
        const { result, rerender } = setup(vi.fn<Search>().mockRejectedValue(new Error("500")));
        rerender({ input: "daft" });
        await wait(350);
        expect(result.current).toMatchObject({ status: "error", results: [] });
    });

    it("przerywa stare żądanie, gdy pojawi się nowe", async () => {
        const search = vi.fn<Search>().mockReturnValue(new Promise(() => {})); // nigdy się nie kończy
        const { rerender } = setup(search);
        rerender({ input: "daft" });
        await wait(350);
        rerender({ input: "queen" });
        await wait(350);

        expect(search.mock.calls[0][1].aborted).toBe(true);
        expect(search.mock.calls[1][1].aborted).toBe(false);
    });

    it("searchNow omija opóźnienie", async () => {
        const search = vi.fn<Search>().mockResolvedValue([]);
        const { result, rerender } = setup(search);
        rerender({ input: "daft" });
        await act(async () => result.current.searchNow());
        expect(search).toHaveBeenCalledWith("daft", expect.any(AbortSignal));
    });
});
