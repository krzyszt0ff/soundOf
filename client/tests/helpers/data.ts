import type { FeedPin } from "@/src/api/feed";
import type { AppNotification } from "@/src/api/notifications";
import type { PinDetails, PinSummary } from "@/src/api/pins";

export const pinDetails = (id: string, change: Partial<PinDetails> = {}): PinDetails => ({
    id, lat: 53, lon: 23, hue: 135, description: "", publishedAt: "2026-03-05T12:00:00Z", visibility: "public",
    author: { username: "ola", displayName: null, avatarUrl: null },
    track: { title: `Song ${id}`, deezerId: 42, artists: ["A", "B"], album: "Album", coverUrl: null },
    likeCount: 4, commentCount: 2, likedByMe: false, canDelete: false, ...change,
});

export const feedPin = (id: string, change: Partial<FeedPin> = {}): FeedPin =>
    ({ ...pinDetails(id), distanceM: 1530, ...change });

export const pinSummary = (id: string, change: Partial<PinSummary> = {}): PinSummary => ({
    id, trackTitle: `Song ${id}`, artists: ["A", "B"], coverUrl: null, publishedAt: "2026-03-05T12:00:00Z",
    likeCount: 1200, commentCount: 2, lat: 53, lon: 23, ...change,
});

export const notification = (id: string, change: Partial<AppNotification> = {}): AppNotification => ({
    id, type: "follow", createdAt: "2026-01-01T00:00:00Z", read: false, pin: null, comment: null,
    actor: { username: `user_${id}`, displayName: null, avatarUrl: null }, ...change,
});
