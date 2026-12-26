import { act } from "@testing-library/react";
import { vi } from "vitest";

// Atrapy funkcji przeglądarki, których nie ma w jsdom

export class FakeAudio extends EventTarget {
    static last: FakeAudio;
    src = "";
    preload = "";
    loop = false;
    currentTime = 0;
    paused = true;
    play = vi.fn(async () => { this.paused = false; });
    pause = vi.fn(() => {
        if (this.paused) return;
        this.paused = true;
        this.dispatchEvent(new Event("pause"));
    });
    load = vi.fn();
    removeAttribute = vi.fn();
    constructor() {
        super();
        FakeAudio.last = this;
    }
    emit(type: string) {
        act(() => { this.dispatchEvent(new Event(type)); });
    }
}

// Zapamiętuje obserwowane elementy, a scrollTo udaje, że element pojawił się na ekranie
export class FakeIntersectionObserver {
    static active = new Set<FakeIntersectionObserver>();
    private elements = new Set<Element>();
    constructor(private callback: IntersectionObserverCallback) {
        FakeIntersectionObserver.active.add(this);
    }
    observe(element: Element) { this.elements.add(element); }
    unobserve(element: Element) { this.elements.delete(element); }
    disconnect() { FakeIntersectionObserver.active.delete(this); }

    static async show(match: (element: Element) => boolean = () => true, intersectionRatio = 1) {
        await act(async () => {
            for (const observer of [...FakeIntersectionObserver.active]) {
                const entries = [...observer.elements].filter(match)
                    .map((target) => ({ target, intersectionRatio, isIntersecting: intersectionRatio > 0 }));
                if (entries.length > 0) {
                    observer.callback(entries as IntersectionObserverEntry[], observer as unknown as IntersectionObserver);
                }
            }
        });
    }
}

// jsdom ukrywa menu z atrybutem popover, ale nie otwiera go po kliknięciu przycisku
function openPopover(event: MouseEvent) {
    const id = (event.target as Element).closest("[popovertarget]")?.getAttribute("popovertarget");
    if (id) document.getElementById(id)!.style.display = "block";
}

export function installBrowserFakes() {
    FakeIntersectionObserver.active.clear();
    vi.stubGlobal("Audio", FakeAudio);
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    vi.stubGlobal("ResizeObserver", class {
        constructor(private callback: () => void) {}
        observe() { this.callback(); }
        disconnect() {}
    });
    Element.prototype.scrollIntoView = vi.fn();
    Element.prototype.scrollTo = vi.fn() as typeof Element.prototype.scrollTo;
    HTMLElement.prototype.hidePopover = function () { this.style.display = ""; };
    document.addEventListener("click", openPopover); // ponowne dodanie tej samej funkcji nic nie zmienia
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () {
        if (!this.open) return;
        this.open = false;
        this.dispatchEvent(new Event("close"));
    };
}

export function setVisibility(state: "visible" | "hidden") {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    Object.defineProperty(document, "hidden", { value: state === "hidden", configurable: true });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
}

// jsdom nie zna animacji, więc React nasłuchuje wersji nazwy z przedrostkiem "webkit". Wysyłamy obie.
export function finish(element: Element, kind: "Animation" | "Transition", propertyName?: string) {
    act(() => {
        for (const type of [`${kind.toLowerCase()}end`, `webkit${kind}End`]) {
            element.dispatchEvent(Object.assign(new Event(type, { bubbles: true }), { propertyName }));
        }
    });
}
