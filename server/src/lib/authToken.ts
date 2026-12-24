import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export type AuthUser = { id: string; role: string };

export function verifyAuthToken(token: string): AuthUser | null {
    try {
        const payload = jwt.verify(token, env.JWT_SECRET);
        if (typeof payload === "string" || typeof payload.id !== "string") return null;
        return { id: payload.id, role: typeof payload.role === "string" ? payload.role : "user" };
    } catch {
        return null;
    }
}