/* User profile */
export function profileHref(username: string): string {
    return `/u/${encodeURIComponent(username)}`;
}