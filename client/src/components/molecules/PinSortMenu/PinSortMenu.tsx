"use client";

import { usePathname, useRouter } from "next/navigation";
import { PIN_SORTS, type PinSort } from "@/src/api/profile";
import { SlidersHorizontal } from "@/src/components/atoms/Icon/icons";
import { Menu } from "@/src/components/molecules/Menu/Menu";

const SORT_LABELS: Record<PinSort, string> = {
    newest: "Newest first",
    oldest: "Oldest first",
    likes: "Most liked",
    comments: "Most commented",
};

type PinSortMenuProps = {
    sort: PinSort;
    className?: string;
};

export function PinSortMenu({ sort, className }: PinSortMenuProps) {
    const router = useRouter();
    const pathname = usePathname();

    return (
        <Menu
            label={`Sort pins: ${SORT_LABELS[sort]}`}
            icon={<SlidersHorizontal size={22} />}
            className={className}
            items={PIN_SORTS.map((option) => ({
                label: SORT_LABELS[option],
                selected: option === sort,
                onSelect: () =>
                    router.replace(option === "newest" ? pathname : `${pathname}?sort=${option}`, { scroll: false }),
            }))}
        />
    );
}