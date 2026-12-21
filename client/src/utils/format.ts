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