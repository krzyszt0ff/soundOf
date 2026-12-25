import { prisma } from "../lib/prisma.js";
import { nicheScoreOfDeezerTrack } from "./niche.js";
import { isOnline, sendToUser } from "../realtime/socketServer.js";
import { levelInfo } from "./levels.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const DROP_AWARDS_PER_DAY = 5; // pins past this still get posted, they just don't earn XP

// what a single award is worth, given the pin's niche score (0..1)
export function dropXp(niche: number): number {
    return Math.round(5 + 45 * niche);
}

export function likeXp(niche: number): number {
    return Math.round(3 * (1 + 3 * niche));
}

async function safely(label: string, task: () => Promise<number>): Promise<number> {
    try {
        return await task();
    } catch (err) {
        console.error(`XP error (${label}):`, err);
        return 0;
    }
}

type DroppedPin = { id: string; trackId: string; nicheScore: number };

async function dropAwardsToday(userId: string): Promise<number> {
    return prisma.xpEvent.count({
        where: {
            user_id: userId,
            reason: "pin_drop",
            created_at: { gte: new Date(Date.now() - DAY_MS) },
        },
    });
}

async function announceXp(userId: string, amount: number, reason: "pin_drop" | "pin_like") {
    if (!isOnline(userId)) return;
    try {
        const total = await totalXp(userId);
        const level = levelInfo(total);
        const leveledUp = level.level > levelInfo(total - amount).level;
        sendToUser(userId, { type: "xp:gained", amount, reason, level, leveled_up: leveledUp });
    } catch (err) {
        console.error("XP announce error:", err);
    }
}

// returns the XP actually awarded: 0 past the daily limit or when this track already paid out
export function awardPinDrop(userId: string, pin: DroppedPin): Promise<number> {
    return safely("pin drop", async () => {
        const awardedToday = await dropAwardsToday(userId);
        if (awardedToday >= DROP_AWARDS_PER_DAY) return 0;

        const amount = dropXp(pin.nicheScore);
        const { count } = await prisma.xpEvent.createMany({
            data: [{ user_id: userId, amount, reason: "pin_drop", pin_id: pin.id, track_id: pin.trackId }],
            skipDuplicates: true, // this user already earned XP for this track
        });
        if (count === 0) return 0;
        await announceXp(userId, amount, "pin_drop");
        return amount;
    });
}

// the pin's owner earns XP once per person who likes it, and never for liking their own pin
export function awardPinLike(likerId: string, pinId: string): Promise<number> {
    return safely("pin like", async () => {
        const pin = await prisma.pin.findUnique({
            where: { id: pinId },
            select: { user_id: true, niche_score: true },
        });
        if (!pin || pin.user_id === likerId) return 0;

        const amount = likeXp(pin.niche_score);
        const { count } = await prisma.xpEvent.createMany({
            data: [{ user_id: pin.user_id, amount, reason: "pin_like", pin_id: pinId, actor_id: likerId }],
            skipDuplicates: true, // this person's like already paid out (like -> unlike -> like)
        });
        if (count === 0) return 0;
        await announceXp(pin.user_id, amount, "pin_like");
        return amount;
    });
}

export async function totalXp(userId: string): Promise<number> {
    const { _sum } = await prisma.xpEvent.aggregate({
        where: { user_id: userId },
        _sum: { amount: true },
    });
    return _sum.amount ?? 0; // SUM over zero rows is NULL, not 0
}

export type DropXpPreview = {
    niche_score: number;
    xp: number; // what dropping this track would earn right now
    status: "ok" | "already_earned" | "daily_limit";
};

export async function previewDropXp(userId: string, deezerTrackId: number): Promise<DropXpPreview> {
    const [niche, earnedForTrack, awardedToday] = await Promise.all([
        nicheScoreOfDeezerTrack(deezerTrackId),
        prisma.xpEvent.count({
            where: { user_id: userId, reason: "pin_drop", track: { deezer_id: String(deezerTrackId) } },
        }),
        dropAwardsToday(userId),
    ]);

    if (earnedForTrack > 0) return { niche_score: niche, xp: 0, status: "already_earned" };
    if (awardedToday >= DROP_AWARDS_PER_DAY) return { niche_score: niche, xp: 0, status: "daily_limit" };
    return { niche_score: niche, xp: dropXp(niche), status: "ok" };
}