const dateFormatter = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
});

export function formatDate(iso: string): string {
    return dateFormatter.format(new Date(iso));
}

const countFormatter = new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
});

export function formatCount(n: number): string {
    return countFormatter.format(n);
}

const metersFormatter = new Intl.NumberFormat("en", {
    style: "unit",
    unit: "meter",
    unitDisplay: "short",
});

const kilometersFormatter = new Intl.NumberFormat("en", {
    style: "unit",
    unit: "kilometer",
    unitDisplay: "short",
    maximumFractionDigits: 1,
});

export function formatDistance(meters: number): string {
    if (meters < 950) return metersFormatter.format(Math.max(10, Math.round(meters / 10) * 10));
    return kilometersFormatter.format(meters / 1000);
}

const relativeFormatter = new Intl.RelativeTimeFormat("en", { numeric: "auto", style: "short" });

const TIME_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 365 * 24 * 60 * 60],
    ["month", 30 * 24 * 60 * 60],
    ["week", 7 * 24 * 60 * 60],
    ["day", 24 * 60 * 60],
    ["hour", 60 * 60],
    ["minute", 60],
];

export function formatRelativeTime(iso: string, now: number = Date.now()): string {
    const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
    for (const [unit, size] of TIME_UNITS) {
        if (Math.abs(seconds) >= size) return relativeFormatter.format(Math.round(seconds / size), unit);
    }
    return "just now";
}