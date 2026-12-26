import { beforeEach, describe, expect, it, vi } from "vitest";

const { xpEvent, pin, socket, niche } = vi.hoisted(() => ({
    xpEvent: { count: vi.fn(), createMany: vi.fn(), aggregate: vi.fn() },
    pin: { findUnique: vi.fn() },
    socket: { isOnline: vi.fn(), sendToUser: vi.fn() },
    niche: { nicheScoreOfDeezerTrack: vi.fn() },
}));
vi.mock("../src/lib/prisma.js", () => ({ prisma: { xpEvent, pin } }));
vi.mock("../src/realtime/socketServer.js", () => socket);
vi.mock("../src/services/niche.js", () => niche);

import { awardPinDrop, awardPinLike, dropXp, likeXp, previewDropXp, totalXp } from "../src/services/xp.js";

const droppedPin = { id: "pin-1", trackId: "track-1", nicheScore: 1 };

beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Domyślny scenariusz: nic dziś nie dodano, zapis się udaje, użytkownik jest offline
    xpEvent.count.mockResolvedValue(0);
    xpEvent.createMany.mockResolvedValue({ count: 1 });
    socket.isOnline.mockReturnValue(false);
});

describe("przeliczniki XP", () => {
    it.each([[0, 5], [0.5, 28], [1, 50]])("dropXp(%f) = %i", (n, xp) => expect(dropXp(n)).toBe(xp));
    it.each([[0, 3], [1, 12]])("likeXp(%f) = %i", (n, xp) => expect(likeXp(n)).toBe(xp));
});

describe("awardPinDrop", () => {
    it("przyznaje XP i zapisuje zdarzenie", async () => {
        expect(await awardPinDrop("user-1", droppedPin)).toBe(50);
        expect(xpEvent.createMany).toHaveBeenCalledWith({
            data: [{ user_id: "user-1", amount: 50, reason: "pin_drop", pin_id: "pin-1", track_id: "track-1" }],
            skipDuplicates: true,
        });
    });

    it("piąty pin dnia jeszcze daje XP, szósty już nie", async () => {
        xpEvent.count.mockResolvedValueOnce(4);
        expect(await awardPinDrop("user-1", droppedPin)).toBe(50);

        xpEvent.count.mockResolvedValueOnce(5);
        expect(await awardPinDrop("user-1", droppedPin)).toBe(0);
        expect(xpEvent.createMany).toHaveBeenCalledTimes(1);
    });

    it("nie płaci drugi raz za ten sam utwór", async () => {
        xpEvent.createMany.mockResolvedValue({ count: 0 }); // baza pominęła duplikat
        expect(await awardPinDrop("user-1", droppedPin)).toBe(0);
    });

    it("błąd bazy daje 0 zamiast wyjątku", async () => {
        xpEvent.count.mockRejectedValue(new Error("db down"));
        await expect(awardPinDrop("user-1", droppedPin)).resolves.toBe(0);
    });

    it("powiadamia użytkownika online o awansie", async () => {
        socket.isOnline.mockReturnValue(true);
        xpEvent.aggregate.mockResolvedValue({ _sum: { amount: 60 } }); // było 10, jest 60

        await awardPinDrop("user-1", droppedPin);

        expect(socket.sendToUser).toHaveBeenCalledWith(
            "user-1",
            // objectContaining sprawdza tylko wymienione pola
            expect.objectContaining({ type: "xp:gained", amount: 50, leveled_up: true }),
        );
    });

    it("nie zgłasza awansu, gdy poziom się nie zmienił", async () => {
        socket.isOnline.mockReturnValue(true);
        xpEvent.aggregate.mockResolvedValue({ _sum: { amount: 150 } }); // 100 -> 150, wciąż poziom 2

        await awardPinDrop("user-1", droppedPin);

        expect(socket.sendToUser).toHaveBeenCalledWith("user-1", expect.objectContaining({ leveled_up: false }));
    });
});

describe("awardPinLike", () => {
    it("daje XP właścicielowi pina, a nie lajkującemu", async () => {
        pin.findUnique.mockResolvedValue({ user_id: "owner", niche_score: 1 });

        expect(await awardPinLike("liker", "pin-1")).toBe(12);
        const { data } = xpEvent.createMany.mock.calls[0][0];
        expect(data[0]).toMatchObject({ user_id: "owner", actor_id: "liker" });
    });

    it("nie nagradza lajkowania własnego pina", async () => {
        pin.findUnique.mockResolvedValue({ user_id: "me", niche_score: 1 });
        expect(await awardPinLike("me", "pin-1")).toBe(0);
        expect(xpEvent.createMany).not.toHaveBeenCalled();
    });

    it("zwraca 0, gdy pin nie istnieje", async () => {
        pin.findUnique.mockResolvedValue(null);
        expect(await awardPinLike("me", "pin-1")).toBe(0);
    });
});

it("totalXp zamienia NULL z bazy na 0", async () => {
    xpEvent.aggregate.mockResolvedValue({ _sum: { amount: null } });
    expect(await totalXp("user-1")).toBe(0);
});

describe("previewDropXp", () => {
    // Kolejność ma znaczenie: pierwszy count to ten utwór, drugi to dzisiejsze nagrody
    it.each([
        { track: 0, today: 0, xp: 50, status: "ok" },
        { track: 1, today: 0, xp: 0, status: "already_earned" },
        { track: 0, today: 5, xp: 0, status: "daily_limit" },
    ])("status $status", async ({ track, today, xp, status }) => {
        niche.nicheScoreOfDeezerTrack.mockResolvedValue(1);
        xpEvent.count.mockResolvedValueOnce(track).mockResolvedValueOnce(today);

        expect(await previewDropXp("user-1", 123)).toEqual({ niche_score: 1, xp, status });
    });
});
