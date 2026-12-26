import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, api, createPin, createUser } from "./helpers/data.js";

let author: TestUser, other: TestUser, admin: TestUser;
let pinId: string;

beforeEach(async () => {
    author = await createUser("author");
    other = await createUser("other");
    admin = await createUser("admin", "admin");
    pinId = (await createPin(author)).id;
});

describe("usuwanie pina", () => {
    it("nie działa na cudzym pinie", async () => {
        expect((await api(other, "delete", `/pins/${pinId}`)).status).toBe(404);
        expect(await prisma.pin.count()).toBe(1); // sam status nie wystarczy, sprawdzamy też bazę
    });

    it("działa dla autora", async () => {
        expect((await api(author, "delete", `/pins/${pinId}`)).status).toBe(204);
        expect(await prisma.pin.count()).toBe(0);
    });

    it("działa dla admina", async () => {
        expect((await api(admin, "delete", `/pins/${pinId}`)).status).toBe(204);
    });
});

describe("komentarze", () => {
    async function addComment(user: TestUser, comment = "Super!") {
        const res = await api(user, "post", `/pins/${pinId}/comment`).send({ comment });
        expect(res.status).toBe(201);
        return res.body.comment.id as string;
    }

    it("can_delete zależy od tego, kto patrzy", async () => {
        await addComment(other);
        const canDelete = async (viewer: TestUser) =>
            (await api(viewer, "get", `/pins/${pinId}/comment`)).body.comments[0].can_delete;

        expect(await canDelete(other)).toBe(true);
        expect(await canDelete(author)).toBe(false);
        expect(await canDelete(admin)).toBe(true);
    });

    it("cudzego komentarza nie da się usunąć, własny tak", async () => {
        const id = await addComment(other);
        expect((await api(author, "delete", `/pins/${pinId}/comment/${id}`)).status).toBe(404);
        expect((await api(other, "delete", `/pins/${pinId}/comment/${id}`)).status).toBe(204);
    });

    it("pusty komentarz daje 400", async () => {
        const res = await api(other, "post", `/pins/${pinId}/comment`).send({ comment: "   " });
        expect(res.status).toBe(400);
    });
});

describe("lajki", () => {
    const like = (user: TestUser) => api(user, "post", `/pins/${pinId}/like`);
    const unlike = (user: TestUser) => api(user, "delete", `/pins/${pinId}/like`);

    it("dwa lajki tej samej osoby liczą się jako jeden", async () => {
        await like(other);
        await like(other);
        const { body } = await api(other, "get", `/pins/${pinId}`);
        expect(body.pin).toMatchObject({ liked_by_me: true, _count: { likes: 1 } });
    });

    it("like, unlike, like daje autorowi XP tylko raz", async () => {
        await like(other);
        await unlike(other);
        await like(other);
        const { body } = await api(author, "get", "/profile/me");
        expect(body.profile.level.xp).toBe(3);
    });

    it("własny lajk nie daje XP ani powiadomienia", async () => {
        await like(author);
        expect(await prisma.xpEvent.count()).toBe(0);
        expect(await prisma.notification.count()).toBe(0);
    });

    it("cofnięcie lajka usuwa powiadomienie", async () => {
        await like(other);
        expect(await prisma.notification.count()).toBe(1);
        await unlike(other);
        expect(await prisma.notification.count()).toBe(0);
    });
});

it("zgłoszony pin znika z feedu zgłaszającego, ale nie innych", async () => {
    const report = (reason: string) => api(other, "post", `/pins/${pinId}/report`).send({ reason });
    await report("spam");
    await report("offensive"); // drugie zgłoszenie aktualizuje pierwsze

    expect(await prisma.pinReport.findMany()).toMatchObject([{ reason: "offensive" }]);
    expect((await api(other, "get", "/feed?lat=53&lon=23&include_seen=true")).body.pins).toHaveLength(0);
    expect((await api(admin, "get", "/feed?lat=53&lon=23")).body.pins).toHaveLength(1);
});
