export const PIN_COLORS = ["cyan", "magenta", "yellow", "green"] as const;

export type PinColor = (typeof PIN_COLORS)[number];

/* Pin color currently randomised, in future users will be able to select it (probably) */
export function colorForId(id: string): PinColor {
    let hash = 0;
    for (const char of id) {
        hash = (hash * 31 + char.charCodeAt(0)) | 0;
    }
    return PIN_COLORS[Math.abs(hash) % PIN_COLORS.length];
}