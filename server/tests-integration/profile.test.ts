import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, api, createUser, follow } from "./helpers/data.js";

let jan: TestUser, ola: TestUser;

beforeEach(async () => {
    jan = await createUser("jan");
    ola = await createUser("ola");
});

describe("obserwowanie", () => {
    it("jest widoczne z obu stron i daje się cofnąć", async () => {
        await api(jan, "post", `/profile/${ola.id}/follow`);

        const olaSeenByJan = await api(jan, "get", "/profile/u/ola");
        expect(olaSeenByJan.body.profile).toMatchObject({ is_me: false, followed_by_me: true, follows_me: false });
        const janSeenByOla = await api(ola, "get", "/profile/u/jan");
        expect(janSeenByOla.body.profile).toMatchObject({ followed_by_me: false, follows_me: true });

        await api(jan, "delete", `/profile/${ola.id}/follow`);
        expect(await prisma.userFollowing.count()).toBe(0);
        expect(await prisma.notification.count()).toBe(0); // powiadomienie też znika
    });

    it("nie można obserwować siebie", async () => {
        expect((await api(jan, "post", `/profile/${jan.id}/follow`)).status).toBe(400);
    });

    it("listy followers i following nie są zamienione miejscami", async () => {
        await follow(jan, ola);
        const list = async (kind: string) =>
            (await api(jan, "get", `/profile/${ola.id}/${kind}`)).body.users.map((u: { id: string }) => u.id);
        expect(await list("followers")).toEqual([jan.id]);
        expect(await list("following")).toEqual([]);
    });
});

describe("edycja profilu", () => {
    it("zmienia tylko przesłane pola", async () => {
        await api(jan, "patch", "/profile/me").send({ bio: "Cześć" });
        const { body } = await api(jan, "patch", "/profile/me").send({ display_name: "Janek" });
        expect(body.profile).toMatchObject({ bio: "Cześć", display_name: "Janek", user: { username: "jan" } });
    });

    it("zajęta nazwa daje 409, także pisana wielkimi literami", async () => {
        const res = await api(jan, "patch", "/profile/me").send({ username: "OLA" });
        expect(res.status).toBe(409);
        expect(res.body.error.fieldErrors).toHaveProperty("username");
    });
});

describe("powiadomienia", () => {
    beforeEach(async () => {
        // trzy osoby zaczynają obserwować Jana
        for (const name of ["user_a", "user_b", "user_c"]) {
            await api(await createUser(name), "post", `/profile/${jan.id}/follow`);
        }
    });

    it("stronicowanie zwraca wszystkie, od najnowszego", async () => {
        const first = (await api(jan, "get", "/notifications?limit=2")).body;
        const second = (await api(jan, "get", `/notifications?limit=2&cursor=${first.next_cursor}`)).body;
        const names = [...first.notifications, ...second.notifications].map((n) => n.actor.username);
        expect(names).toEqual(["user_c", "user_b", "user_a"]);
        expect(second.next_cursor).toBeNull();
    });

    it("oznaczanie jako przeczytane zmienia licznik", async () => {
        const unread = async () => (await api(jan, "get", "/notifications/unread-count")).body.count;
        const { notifications } = (await api(jan, "get", "/notifications")).body;

        await api(jan, "post", "/notifications/read").send({ ids: [notifications[0].id] });
        expect(await unread()).toBe(2);
        await api(jan, "post", "/notifications/read"); // bez ids: wszystkie
        expect(await unread()).toBe(0);
    });

    it("nie da się ruszyć cudzych powiadomień", async () => {
        const { id } = (await api(jan, "get", "/notifications")).body.notifications[0];
        expect((await api(ola, "delete", `/notifications/${id}`)).status).toBe(404);
        await api(ola, "post", "/notifications/read").send({ ids: [id] });
        await api(ola, "delete", "/notifications");
        expect(await prisma.notification.count({ where: { recipient_id: jan.id, read_at: null } })).toBe(3);
    });
});
