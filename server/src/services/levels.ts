const XP_PER_STEP = 50;

// level L starts at 50·(L−1)² XP: 0, 50, 200, 450, 800, 1250…
// every level asks for a bit more than the one before
export function levelStart(level: number): number {
    return XP_PER_STEP * (level - 1) ** 2;
}

export function levelInfo(xp: number) {
    const level = Math.floor(Math.sqrt(xp / XP_PER_STEP)) + 1;
    return {
        xp,
        level,
        level_start: levelStart(level),
        next_level_at: levelStart(level + 1),
    };
}

export type LevelInfo = ReturnType<typeof levelInfo>;