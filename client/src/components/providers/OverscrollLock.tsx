"use client";

import { useEffect } from "react";

// In a home-screen web app iOS rubber-bands the whole page, fixed elements included,
// whenever a vertical drag hits something that can't scroll any further.
// We cancel those drags on their first move, before iOS can start the bounce.
export function OverscrollLock() {
    useEffect(() => {
        let startX = 0;
        let startY = 0;

        function onTouchStart(e: TouchEvent) {
            const touch = e.touches[0];
            if (!touch) return;
            startX = touch.clientX;
            startY = touch.clientY;
        }

        function onTouchMove(e: TouchEvent) {
            // pinch zoom, and drags that are already scrolling, are not ours to judge
            if (e.touches.length !== 1 || !e.cancelable) return;
            if (!(e.target instanceof Element)) return;
            if (e.target.closest('input[type="range"]')) return; // HueSlider drags natively

            const touch = e.touches[0];
            if (!touch) return;
            const dx = startX - touch.clientX;
            const dy = startY - touch.clientY; // > 0: content would scroll down

            // the page only ever bounces vertically, so sideways (or not-yet-vertical) moves are left alone
            if (Math.abs(dx) >= Math.abs(dy)) return;

            // walk up from the finger: can anything still scroll this way?
            for (let el: Element | null = e.target; el; el = el.parentElement) {
                if (canScrollVertically(el, dy)) return;
                // a modal sheet is a dead end: never scroll the page behind it
                if (el instanceof HTMLDialogElement && el.matches(":modal")) break;
            }

            e.preventDefault();
        }

        document.addEventListener("touchstart", onTouchStart, { passive: true });
        document.addEventListener("touchmove", onTouchMove, { passive: false });
        return () => {
            document.removeEventListener("touchstart", onTouchStart);
            document.removeEventListener("touchmove", onTouchMove);
        };
    }, []);

    return null;
}

function canScrollVertically(el: Element, dy: number): boolean {
    const { overflowY } = getComputedStyle(el);
    if (overflowY !== "auto" && overflowY !== "scroll") return false;

    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return false; // a scroll container with nothing to scroll

    return dy > 0 ? Math.ceil(el.scrollTop) < max : el.scrollTop > 0;
}