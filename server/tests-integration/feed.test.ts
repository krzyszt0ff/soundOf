import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, api, createPin, createUser } from "./helpers/data.js";

let author: TestUser, viewer: TestUser;

beforeEach(async () => {
    author = await createUser("author");
    viewer = await createUser("viewer");
});

const ids = (body: { pins: { id: string }[] }) => body.pins.map((p) => p.id);
const getFeed = async (query = "") => (await api(viewer, "get", `/feed?lat=53&lon=23${query}`)).body;

it("sortuje od najbliższego i podaje odległość", async () => {
    const far = await createPin(author, { lat: 53.2, lon: 23 });
    const near = await createPin(author, { lat: 53.01, lon: 23 });

    const body = await getFeed();
    expect(ids(body)).toEqual([near.id, far.id]);
    // 0,01 stopnia szerokości to około 1,1 km
    expect(body.pins[0].distance_m).toBeGreaterThan(1050);
    expect(body.pins[0].distance_m).toBeLessThan(1150);
});

it("kolejne strony nie gubią ani nie powtarzają pinów", async () => {
    const created: string[] = [];
    // po dwa piny w każdym miejscu: przy równej odległości o kolejności decyduje id
    for (let i = 0; i < 7; i++) {
        created.push((await createPin(author, { lat: 53 + Math.floor(i / 2) / 100, lon: 23 })).id);
    }

    const seen: string[] = [];
    let body = await getFeed("&limit=3");
    seen.push(...ids(body));
    while (body.next_cursor && seen.length < 20) {
        body = (await api(viewer, "get", `/feed?limit=3&cursor=${body.next_cursor}`)).body;
        seen.push(...ids(body));
    }

    expect(seen).toHaveLength(7);
    expect(new Set(seen)).toEqual(new Set(created));
});

describe("obejrzane piny", () => {
    let pinId: string;

    beforeEach(async () => {
        pinId = (await createPin(author)).id;
    });

    it("znikają, ale include_seen je przywraca", async () => {
        // klient wysyła JSON jako text/plain, więc test robi to samo
        const res = await api(viewer, "post", "/feed/seen").type("text/plain").send(JSON.stringify({ pin_ids: [pinId] }));
        expect(res.status).toBe(204);

        expect(ids(await getFeed())).toEqual([]);
        expect(ids(await getFeed("&include_seen=true"))).toEqual([pinId]);
    });

    it("wracają po 30 dniach", async () => {
        const seen_at = new Date(Date.now() - 31 * 24 * 60 * 60 * 1000);
        await prisma.pinView.create({ data: { user_id: viewer.id, pin_id: pinId, seen_at } });
        expect(ids(await getFeed())).toEqual([pinId]);
    });

    it("odrzucone nie wracają nawet z include_seen", async () => {
        await api(viewer, "post", "/feed/dismiss").send({ pin_id: pinId });
        expect(ids(await getFeed("&include_seen=true"))).toEqual([]);
    });
});

it("zepsuty kursor daje 400", async () => {
    expect((await api(viewer, "get", "/feed?cursor=abc")).status).toBe(400);
});
