export function parseCoord(value: string | string[] | null | undefined, limit: number): number | null {
    if (typeof value !== "string" || value.trim() === "") return null;
    const n = Number(value);
    return Number.isFinite(n) && Math.abs(n) <= limit ? n : null;
}