import request from "supertest";
import { describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { app } from "./helpers/app.js";
import { befriend, createPin, createUser } from "./helpers/data.js";

const jan = { username: "Jan_K", email: "Jan@Test.pl", password: "haslo1234" };

const register = (data: object = jan) => request(app).post("/api/account/register").send(data);
const login = (identifier: string, password = jan.password) =>
    request(app).post("/api/account/login").send({ identifier, password });

describe("rejestracja", () => {
    it("tworzy konto z profilem, hashuje hasło i od razu loguje", async () => {
        const res = await register();

        expect(res.status).toBe(201);
        expect(res.headers["set-cookie"][0]).toMatch(/^token=.+HttpOnly/);

        const user = await prisma.userCredentials.findUniqueOrThrow({
            where: { id: res.body.userId }, include: { profile: true },
        });
        expect(user).toMatchObject({ username: "jan_k", email: "jan@test.pl", user_role: "user" });
        expect(user.profile).not.toBeNull();
        expect(user.password_hash).not.toContain(jan.password);
    });

    it("nie pozwala nadać sobie roli admina", async () => {
        const res = await register({ ...jan, user_role: "admin", role: "admin" });
        const user = await prisma.userCredentials.findUniqueOrThrow({ where: { id: res.body.userId } });
        expect(user.user_role).toBe("user");
    });

    it.each([
        ["nazwa różniąca się wielkością liter", { username: "JAN_K", email: "inny@test.pl" }],
        ["ten sam e-mail", { username: "inny", email: "jan@test.pl" }],
    ])("409: %s", async (_name, change) => {
        await register();
        expect((await register({ ...jan, ...change })).status).toBe(409);
    });

    it("400 z błędami przypisanymi do pól", async () => {
        const res = await register({ ...jan, password: "123" });
        expect(res.status).toBe(400);
        expect(res.body.error.fieldErrors).toHaveProperty("password");
    });
});

describe("logowanie", () => {
    it.each(["Jan_K", "jan_k", "JAN@test.pl"])("działa z identyfikatorem %s", async (identifier) => {
        await register();
        expect((await login(identifier)).status).toBe(200);
    });

    it("złe hasło i nieistniejące konto dają identyczną odpowiedź", async () => {
        await register();
        const wrongPassword = await login("jan_k", "zlehaslo1");
        const noAccount = await login("nikt");

        expect(wrongPassword.status).toBe(401);
        // różnica zdradzałaby, które konta istnieją
        expect(noAccount.status).toBe(wrongPassword.status);
        expect(noAccount.body).toEqual(wrongPassword.body);
    });

    it("ciasteczko z logowania otwiera chronione adresy", async () => {
        await register();
        const cookie = (await login("jan_k")).headers["set-cookie"];
        const me = await request(app).get("/api/profile/me").set("Cookie", cookie);
        expect(me.status).toBe(200);
    });
});

describe("usuwanie konta", () => {
    it("złe hasło niczego nie usuwa", async () => {
        const cookie = (await register()).headers["set-cookie"];
        const res = await request(app).delete("/api/account/me").set("Cookie", cookie).send({ password: "zle" });
        expect(res.status).toBe(403);
        expect(await prisma.userCredentials.count()).toBe(1);
    });

    it("dobre hasło usuwa konto razem z pinami i znajomościami", async () => {
        const res = await register();
        const cookie = res.headers["set-cookie"];
        const janUser = { id: res.body.userId, username: "jan_k", cookie: "" };
        const ola = await createUser("ola");
        await befriend(janUser, ola);
        await createPin(janUser);
        const olasPin = await createPin(ola);

        const deleted = await request(app).delete("/api/account/me").set("Cookie", cookie).send({ password: jan.password });

        expect(deleted.status).toBe(204);
        expect(await prisma.userFollowing.count()).toBe(0);
        expect((await prisma.pin.findMany()).map((p) => p.id)).toEqual([olasPin.id]); // dane Oli zostają
    });
});
