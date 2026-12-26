import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import type { RealtimeMessage } from "../src/realtime/messages.js";
import { notifyFriendsAboutPin } from "../src/services/notifications.js";
import { type TestUser, api, befriend, createPin, createUser } from "./helpers/data.js";
import { startRealtime } from "./helpers/realtime.js";

let realtime: Awaited<ReturnType<typeof startRealtime>>;
let jan: TestUser, ola: TestUser;
let messages: RealtimeMessage[];

beforeEach(async () => {
    realtime = await startRealtime();
    jan = await createUser("jan");
    ola = await createUser("ola");
    messages = await realtime.connect(jan.cookie);
});
afterEach(() => realtime.stop());

const received = (expected: object) => vi.waitFor(() => expect(messages.at(-1)).toMatchObject(expected));

describe("powiadomienia na żywo", () => {
    it("obserwowanie i jego cofnięcie", async () => {
        await api(ola, "post", `/profile/${jan.id}/follow`);
        await received({ type: "notification:new", unread: 1, notification: { type: "follow", actor: { username: "ola" } } });
        await api(ola, "delete", `/profile/${jan.id}/follow`);
        await received({ type: "notification:removed", unread: 0 });
    });

    it("nowy pin znajomego", async () => {
        await befriend(jan, ola);
        const pin = await createPin(ola);
        await notifyFriendsAboutPin(ola.id, pin.id, "public");
        await received({ type: "notification:new", notification: { type: "friend_pin", pin: { track_name: "Song" } } });
    });

    it("lajk daje też XP i informację o poziomie", async () => {
        const pin = await createPin(jan);
        await api(ola, "post", `/pins/${pin.id}/like`);
        await received({ type: "xp:gained", amount: 3, reason: "pin_like", leveled_up: false });
    });

    it("usunięcie powiadomienia i wyczyszczenie listy synchronizuje inne karty", async () => {
        const otherTab = await realtime.connect(jan.cookie);
        await api(ola, "post", `/profile/${jan.id}/follow`);
        const { id } = (await api(jan, "get", "/notifications")).body.notifications[0];
        await api(jan, "delete", `/notifications/${id}`);
        await received({ type: "notification:removed", ids: [id], unread: 0 });
        await api(jan, "delete", "/notifications");
        await received({ type: "notification:sync", unread: 0 });
        await vi.waitFor(() => expect(otherTab).toEqual(messages));
    });
});

describe("połączenie", () => {
    it("inny adres niż /ws jest odrzucany", async () => {
        const ws = new WebSocket(realtime.url.replace("/ws", "/inny"));
        await expect(new Promise((_resolve, reject) => ws.once("error", reject))).rejects.toThrow("404");
    });
});

describe("heartbeat", () => {
    it("zamyka połączenia, które przestały odpowiadać, a żywe zostawia", async () => {
        // tylko setInterval jest sztuczny, sieć działa normalnie
        vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
        const local = await startRealtime();
        try {
            const options = { headers: { cookie: ola.cookie, origin: "http://localhost:3000" } };
            const dead = new WebSocket(local.url, { ...options, autoPong: false });
            const live = new WebSocket(local.url, options);
            await Promise.all([dead, live].map((ws) => new Promise((resolve) => ws.once("open", resolve))));

            const pinged = Promise.all([dead, live].map((ws) => new Promise((resolve) => ws.once("ping", resolve))));
            vi.advanceTimersByTime(30_000); // pierwszy ping
            await pinged;
            await new Promise((resolve) => setTimeout(resolve, 100)); // czas na odpowiedź "pong"
            const closed = new Promise((resolve) => dead.once("close", resolve));
            vi.advanceTimersByTime(30_000); // drugi: kto nie odpowiedział, wypada
            await closed;

            expect(live.readyState).toBe(WebSocket.OPEN);
            live.terminate();
        } finally {
            vi.useRealTimers();
            await local.stop();
        }
    });
});
