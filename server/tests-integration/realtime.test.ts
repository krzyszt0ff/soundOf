import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type TestUser, api, createPin, createUser } from "./helpers/data.js";
import { startRealtime } from "./helpers/realtime.js";

let realtime: Awaited<ReturnType<typeof startRealtime>>;
let author: TestUser, other: TestUser;

beforeEach(async () => {
    realtime = await startRealtime();
    author = await createUser("author");
    other = await createUser("other");
});
afterEach(() => realtime.stop());

describe("WebSocket", () => {
    it("odrzuca połączenie bez tokenu", async () => {
        await expect(realtime.connect("")).rejects.toThrow("401");
    });

    it("odrzuca połączenie z obcej strony", async () => {
        await expect(realtime.connect(author.cookie, "https://evil.example")).rejects.toThrow("403");
    });

    it("dostarcza powiadomienie tylko odbiorcy", async () => {
        const toAuthor = await realtime.connect(author.cookie);
        const toOther = await realtime.connect(other.cookie);
        const pin = await createPin(author);

        await api(other, "post", `/pins/${pin.id}/comment`).send({ comment: "Super!" });

        // Wiadomość przychodzi asynchronicznie, więc waitFor ponawia sprawdzenie, aż się uda
        await vi.waitFor(() => expect(toAuthor).toHaveLength(1));
        expect(toAuthor[0]).toMatchObject({
            type: "notification:new", unread: 1, notification: { type: "pin_comment", comment: "Super!" },
        });
        expect(toOther).toHaveLength(0);
    });
});
