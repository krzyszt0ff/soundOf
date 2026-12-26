import type { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { verifyAuthToken } from "../src/lib/authToken.js";
import { requireAuth } from "../src/middleware/requireAuth.js";

const SECRET = process.env.JWT_SECRET!; // wartość z vitest.config.ts
const HOUR = 60 * 60;
const sign = (payload: object, expiresIn = HOUR) => jwt.sign(payload, SECRET, { expiresIn });

describe("verifyAuthToken", () => {
    it("zwraca użytkownika z poprawnego tokenu", () => {
        expect(verifyAuthToken(sign({ id: "u1", role: "admin" }))).toEqual({ id: "u1", role: "admin" });
    });

    it("bez roli przyjmuje 'user'", () => {
        expect(verifyAuthToken(sign({ id: "u1" }))?.role).toBe("user");
    });

    it.each([
        ["podpisany innym sekretem", jwt.sign({ id: "u1" }, "another-secret-that-is-long-enough-123")],
        ["wygasły", sign({ id: "u1" }, -1)],
        ["bez id", sign({ role: "admin" })],
        ["nie-JWT", "abc"],
    ])("odrzuca token: %s", (_name, token) => {
        expect(verifyAuthToken(token)).toBeNull();
    });
});

describe("requireAuth", () => {
    // Middleware dostaje req, res i next, więc wystarczą atrapy. Nie trzeba stawiać serwera.
    const next = vi.fn();
    const res = { status: vi.fn(), json: vi.fn(), cookie: vi.fn() };

    function run(token?: string) {
        const req = { cookies: { token } } as unknown as Request;
        requireAuth(req, res as unknown as Response, next);
        return req;
    }

    beforeEach(() => {
        vi.resetAllMocks();
        res.status.mockReturnValue(res); // pozwala na łańcuch res.status(401).json(...)
        res.json.mockReturnValue(res);
    });

    it.each([["brak tokenu", undefined], ["zły token", "abc"]])("%s: 401 i brak next()", (_name, token) => {
        run(token);
        expect(res.status).toHaveBeenCalledWith(401);
        expect(next).not.toHaveBeenCalled();
    });

    it("ustawia req.user i przepuszcza dalej", () => {
        const req = run(sign({ id: "u1", role: "user" }, 48 * HOUR));
        expect(req.user).toEqual({ id: "u1", role: "user" });
        expect(next).toHaveBeenCalledOnce();
        expect(res.cookie).not.toHaveBeenCalled(); // zostało ponad 24 h, nie odnawiamy
    });

    it("odnawia token, gdy zostało mniej niż 24 h", () => {
        run(sign({ id: "u1", role: "user" }, HOUR));
        const [name, fresh, options] = res.cookie.mock.calls[0];
        expect(name).toBe("token");
        expect(verifyAuthToken(fresh)).toEqual({ id: "u1", role: "user" });
        expect(options).toMatchObject({ httpOnly: true, sameSite: "lax" });
    });
});
