import jwt from "jsonwebtoken";
import request from "supertest";
import type { PinVisibility } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";
import { app } from "./app.js";

export const BIALYSTOK = { lat: 53.1325, lon: 23.1688 };

export type TestUser = { id: string; username: string; cookie: string };

// Zapis prosto do bazy. Rejestracja przez API liczy bcrypt, więc spowolniłaby każdy test.
export async function createUser(username: string, role = "user"): Promise<TestUser> {
    const { id } = await prisma.userCredentials.create({
        data: {
            username, email: `${username}@test.pl`, password_hash: "-", user_role: role, profile: { create: {} },
        },
    });
    const token = jwt.sign({ id, role }, process.env.JWT_SECRET!, { expiresIn: "7d" });
    return { id, username, cookie: `token=${token}` };
}

export async function follow(follower: TestUser, followee: TestUser) {
    await prisma.userFollowing.create({ data: { follower_id: follower.id, followee_id: followee.id } });
}

// Znajomi to osoby, które obserwują się nawzajem
export async function befriend(a: TestUser, b: TestUser) {
    await follow(a, b);
    await follow(b, a);
}

type PinOptions = { visibility?: PinVisibility; lat?: number; lon?: number };

export function createPin(user: TestUser, options: PinOptions = {}) {
    return prisma.pin.create({
        data: {
            ...BIALYSTOK,
            description: "",
            ...options,
            user: { connect: { id: user.id } },
            track: {
                create: {
                    name: "Song", duration_in_s: 100, position_in_album: 1,
                    album: { create: { name: "Album", release_date: new Date("2020-01-01") } },
                },
            },
        },
    });
}

type Method = "get" | "post" | "patch" | "delete";

// Żądanie do API jako dany użytkownik (albo gość, gdy user to null)
export function api(user: TestUser | null, method: Method, path: string) {
    const req = request(app)[method](`/api${path}`);
    return user ? req.set("Cookie", user.cookie) : req;
}
