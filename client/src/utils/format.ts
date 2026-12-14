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