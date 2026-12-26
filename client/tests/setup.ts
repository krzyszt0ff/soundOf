import "@testing-library/jest-dom/vitest"; // dodaje m.in. toBeChecked i toHaveAttribute
import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

afterEach(() => {
    cleanup(); // usuwa wyrenderowane komponenty, żeby testy na siebie nie wpływały
    vi.unstubAllGlobals();
    vi.useRealTimers();
});
