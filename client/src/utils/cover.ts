export function resizeCover(url: string | null, size: number): string | null {
    return url?.replace(/\/\d+x\d+-/, `/${size}x${size}-`) ?? null;
}