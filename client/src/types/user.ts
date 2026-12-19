export type CurrentUser = {
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    followers: number;
    following: number;
    pins: number;
};

export type PublicProfile = CurrentUser & {
    id: string;
    isMe: boolean;
    followedByMe: boolean;
    followsMe: boolean;
};