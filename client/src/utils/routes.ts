/* User profile */
export function profileHref(username: string): string {
    return `/u/${encodeURIComponent(username)}`;
}

export function pinQuery(pin: { id: string; lat: number; lon: number }): string {
    return new URLSearchParams({
        pin: pin.id,
        lat: pin.lat.toFixed(5),
        lng: pin.lon.toFixed(5),
    }).toString();
}

export function pinHref(pin: { id: string; lat: number; lon: number }): string {
    return `/?${pinQuery(pin)}`;
}