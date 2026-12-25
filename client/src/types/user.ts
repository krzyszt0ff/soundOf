export type CurrentUser = {
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    followers: number;
    following: number;
    pins: number;
    level: Level;
};

export type PublicProfile = CurrentUser & {
    id: string;
    isMe: boolean;
    followedByMe: boolean;
    followsMe: boolean;
};

export type Level = {
    level: number;
    xp: number;
    levelStart: number;   // XP at which the current level began
    nextLevelAt: number;  // XP needed for the next level
};