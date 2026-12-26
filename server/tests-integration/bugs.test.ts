// Testy błędów znalezionych w aplikacji. Każdy opisuje POPRAWNE zachowanie, więc jest czerwony,
// dopóki błąd istnieje. Po naprawie zostaje jako zabezpieczenie przed jego powrotem.
import { expect, it, vi } from "vitest";
import { BIALYSTOK, api, createPin, createUser } from "./helpers/data.js";
import { startRealtime } from "./helpers/realtime.js";

it("GET /pins/nearby nie pokazuje cudzych prywatnych pinów", async () => {
    const author = await createUser("author");
    const stranger = await createUser("stranger");
    const visible = await createPin(author, { visibility: "public" });
    await createPin(author, { visibility: "friends" });
    await createPin(author, { visibility: "private" });

    const { body } = await api(stranger, "get", `/pins/nearby?lat=${BIALYSTOK.lat}&lon=${BIALYSTOK.lon}`);
    expect(body.pins.map((p: { id: string }) => p.id)).toEqual([visible.id]);
});

it("GET /profile/:id nie zdradza liczby prywatnych pinów", async () => {
    const author = await createUser("author");
    const stranger = await createUser("stranger");
    await createPin(author, { visibility: "private" });

    const { body } = await api(stranger, "get", `/profile/${author.id}`);
    expect(body.profile._count.pins).toBe(0);
});

it("obserwowanie nieistniejącego profilu daje 404, a nie 500", async () => {
    const jan = await createUser("jan");
    const res = await api(jan, "post", "/profile/3f2b8c1e-5d4a-4b6f-9c7e-1a2b3c4d5e6f/follow");
    expect(res.status).toBe(404);
});

it("jeden lajk wysyła jedno powiadomienie na żywo", async () => {
    const realtime = await startRealtime();
    try {
        const author = await createUser("author");
        const other = await createUser("other");
        const pin = await createPin(author);
        const messages = await realtime.connect(author.cookie);

        await api(other, "post", `/pins/${pin.id}/like`);
        await api(author, "post", "/notifications/read"); // wysyła "sync", czyli znak, że nic więcej nie przyjdzie
        await vi.waitFor(() => expect(messages.at(-1)?.type).toBe("notification:sync"));

        expect(messages.filter((m) => m.type === "notification:new")).toHaveLength(1);
    } finally {
        await realtime.stop();
    }
});
