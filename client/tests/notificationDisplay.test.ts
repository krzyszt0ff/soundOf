import { describe, expect, it } from "vitest";
import type { AppNotification, NotificationType } from "@/src/api/notifications";
import { describeNotification } from "@/src/utils/notificationDisplay";

// Fabryka: daje poprawne powiadomienie, a test zmienia tylko to, co go interesuje
function make(type: NotificationType, change: Partial<AppNotification> = {}): AppNotification {
    return {
        id: "n1", type, createdAt: "2026-01-01T00:00:00Z", read: false, comment: null,
        actor: { username: "ola", displayName: null, avatarUrl: null },
        pin: { id: "p1", lat: 1, lon: 2, trackName: "One More Time", coverUrl: null },
        ...change,
    };
}

const PIN_LINK = "/?pin=p1&lat=1.00000&lng=2.00000";

describe("describeNotification", () => {
    it.each([
        [make("follow", { pin: null }), "ola started following you", null, "/u/ola"],
        [make("pin_like"), "ola liked your pin", "One More Time", PIN_LINK],
        [make("pin_comment", { comment: "Super!" }), "ola commented on your pin", "“Super!”", PIN_LINK],
        [make("friend_pin"), "ola dropped a new pin", "One More Time", PIN_LINK],
    ])("$type", (notification, title, subtitle, href) => {
        expect(describeNotification(notification)).toMatchObject({ title, subtitle, href });
    });

    it("bez pina prowadzi do profilu", () => {
        expect(describeNotification(make("pin_like", { pin: null }))).toMatchObject({ subtitle: null, href: "/u/ola" });
    });
});
