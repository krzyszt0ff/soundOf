/* User profile */
export function profileHref(username: string): string {
    return `/profile/u/${encodeURIComponent(username)}`;
}