import { useRef, type MouseEvent, type PointerEvent as ReactPointerEvent, type RefObject } from "react";

const DRAG_SLOP = 6; // px: smaller moves count as a tap, not a drag
const CLOSE_RATIO = 0.3; // dragging past 30% of the sheet's height closes it
const FLICK_VELOCITY = 0.5; // px/ms: a fast downward flick closes it regardless of distance
const FLICK_WINDOW = 100; // ms: the flick only counts if the finger was still moving right before release

type DragState = {
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocity: number;
    dragging: boolean;
};

type HandleEvent = ReactPointerEvent<HTMLElement>;

export function useDragToClose(sheetRef: RefObject<HTMLElement | null>, onClose: () => void) {
    const drag = useRef<DragState | null>(null);
    const suppressClick = useRef(false);

    function setOffset(offset: number | null) {
        const sheet = sheetRef.current;
        if (!sheet) return;
        sheet.style.translate = offset === null ? "" : `0 ${offset}px`;
        sheet.style.transition = offset === null ? "" : "none";
    }

    function onPointerDown(e: HandleEvent) {
        if (!e.isPrimary || e.button !== 0) return;

        const layer = e.target instanceof Element ? e.target.closest("[popover]") : null;
        if (layer && e.currentTarget.contains(layer)) return;

        suppressClick.current = false;
        drag.current = {
            pointerId: e.pointerId,
            startY: e.clientY,
            lastY: e.clientY,
            lastTime: e.timeStamp,
            velocity: 0,
            dragging: false,
        };
    }

    function onPointerMove(e: HandleEvent) {
        const d = drag.current;
        if (!d || e.pointerId !== d.pointerId) return;
        if (e.buttons === 0) {
            drag.current = null;
            return;
        }

        const offset = Math.max(0, e.clientY - d.startY);
        if (!d.dragging) {
            if (offset < DRAG_SLOP) return;
            d.dragging = true;
            e.currentTarget.setPointerCapture(e.pointerId);
        }

        const dt = e.timeStamp - d.lastTime;
        if (dt > 0) d.velocity = (e.clientY - d.lastY) / dt;
        d.lastY = e.clientY;
        d.lastTime = e.timeStamp;

        setOffset(offset);
    }

    function endDrag(e: HandleEvent, cancelled: boolean) {
        const d = drag.current;
        if (!d || e.pointerId !== d.pointerId) return;
        drag.current = null;
        if (!d.dragging) return;

        suppressClick.current = true;

        const sheet = sheetRef.current;
        const offset = Math.max(0, e.clientY - d.startY);
        const farEnough = sheet !== null && offset > sheet.offsetHeight * CLOSE_RATIO;
        const flicked = e.timeStamp - d.lastTime < FLICK_WINDOW && d.velocity > FLICK_VELOCITY;

        setOffset(null);
        if (!cancelled && (farEnough || flicked)) onClose();
    }

    function onClickCapture(e: MouseEvent<HTMLElement>) {
        if (!suppressClick.current) return;
        suppressClick.current = false;
        e.preventDefault();
        e.stopPropagation();
    }

    return {
        onPointerDown,
        onPointerMove,
        onPointerUp: (e: HandleEvent) => endDrag(e, false),
        onPointerCancel: (e: HandleEvent) => endDrag(e, true),
        onClickCapture,
    };
}