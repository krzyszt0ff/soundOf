import { describe, expect, it } from "vitest";
import { levelInfo, levelStart } from "../src/services/levels.js";

describe("levelStart", () => {
    // it.each uruchamia ten sam test dla każdego wiersza tabeli
    it.each([
        [1, 0],
        [2, 50],
        [3, 200],
        [4, 450],
        [5, 800],
    ])("poziom %i zaczyna się od %i XP", (level, xp) => {
        expect(levelStart(level)).toBe(xp);
    });
});

describe("levelInfo", () => {
    it("nowy użytkownik ma poziom 1", () => {
        expect(levelInfo(0)).toEqual({ xp: 0, level: 1, level_start: 0, next_level_at: 50 });
    });

    // Błędy o jeden najczęściej kryją się na granicach przedziałów
    it.each([
        [49, 1],
        [50, 2],
        [199, 2],
        [200, 3],
    ])("%i XP daje poziom %i", (xp, level) => {
        expect(levelInfo(xp).level).toBe(level);
    });

    it("na progu każdego poziomu zwraca dokładnie ten poziom", () => {
        // sqrt liczy na ułamkach, więc sprawdzamy, czy zaokrąglenia nie psują progów
        for (let level = 1; level <= 200; level++) {
            expect(levelInfo(levelStart(level)).level).toBe(level);
        }
    });
});
