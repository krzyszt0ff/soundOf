import { act, fireEvent, render, screen, within, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchComments } from "@/src/api/comments";
import { PinNotFoundError, deletePin, fetchPinDetails, reportPin, type PinDetails } from "@/src/api/pins";
import { PinSheet } from "@/src/components/organisms/PinSheet/PinSheet";
import { FakeAudio, finish, installBrowserFakes } from "./helpers/browser";
import { pinDetails } from "./helpers/data";

vi.mock("@/src/api/comments", () => ({ fetchComments: vi.fn(), postComment: vi.fn(), deleteComment: vi.fn() }));
vi.mock("@/src/api/pins", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/src/api/pins")>()),
    fetchPinDetails: vi.fn(), deletePin: vi.fn(), reportPin: vi.fn(), setPinLiked: vi.fn(),
}));

const props = { onClose: vi.fn(), onExited: vi.fn(), onHeightChange: vi.fn(), onDeleted: vi.fn() };

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
});

async function setup(change: Partial<PinDetails> = {}) {
    vi.mocked(fetchPinDetails).mockResolvedValue(pinDetails("1", change));
    const view = render(<PinSheet pinId="1" closing={false} {...props} />);
    await act(async () => {});
    return view;
}
const click = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));

describe("PinSheet: wczytywanie", () => {
    it("pokazuje szczegóły pina", async () => {
        await setup({ description: "opis" });
        const sheet = within(screen.getByRole("dialog", { name: "Song 1" }));
        expect(sheet.getByText("Album")).toBeInTheDocument();
        expect(sheet.getByText("opis")).toBeInTheDocument();
        expect(sheet.getByText("05/03/2026")).toBeInTheDocument();
        expect(sheet.getByRole("link", { name: "@ola" })).toHaveAttribute("href", "/u/ola");
        expect(props.onHeightChange).toHaveBeenCalled(); // mapa przesuwa się o wysokość panelu
    });

    it.each([
        [new PinNotFoundError(), "This pin doesn't exist or isn't visible to you."],
        [new Error("500"), "Couldn't load this pin."],
    ])("błąd %s", async (error, text) => {
        vi.mocked(fetchPinDetails).mockRejectedValue(error);
        render(<PinSheet pinId="1" closing={false} {...props} />);
        expect(screen.getByText("Loading…")).toBeInTheDocument();
        expect(await screen.findByText(text)).toBeInTheDocument();
    });

    it("spóźniona odpowiedź dla poprzedniego pina jest ignorowana", async () => {
        let finishFirst!: (pin: PinDetails) => void;
        vi.mocked(fetchPinDetails)
            .mockReturnValueOnce(new Promise((resolve) => { finishFirst = resolve; }))
            .mockResolvedValueOnce(pinDetails("2"));
        const { rerender } = render(<PinSheet pinId="1" closing={false} {...props} />);
        rerender(<PinSheet pinId="2" closing={false} {...props} />);
        expect(await screen.findByRole("dialog", { name: "Song 2" })).toBeInTheDocument();
        await act(async () => finishFirst(pinDetails("1")));
        expect(screen.queryByText("Song 1")).not.toBeInTheDocument();
    });
});

describe("PinSheet: odtwarzanie i komentarze", () => {
    it("odtwarza podgląd", async () => {
        await setup();
        await click("Play preview");
        FakeAudio.last.emit("playing");
        expect(screen.getByRole("button", { name: "Pause preview" })).toBeInTheDocument();
    });

    it("bez utworu z Deezera nie ma przycisku odtwarzania", async () => {
        await setup({ track: { ...pinDetails("1").track, deezerId: null } });
        expect(screen.queryByRole("button", { name: /preview/i })).not.toBeInTheDocument();
    });

    it("pobiera komentarze dopiero po otwarciu zakładki", async () => {
        vi.mocked(fetchComments).mockResolvedValue([]);
        await setup();
        expect(fetchComments).not.toHaveBeenCalled();
        await click(/Comments/);
        await waitFor(() => expect(screen.getByText("No comments yet. Be the first!")).toBeInTheDocument());
        expect(screen.getByRole("button", { name: /Comments/ })).toHaveTextContent("0"); // świeża liczba zamiast 2
        await click(/Comments/);
        expect(screen.getByText(/Shared by/)).toBeInTheDocument();
    });
});

describe("PinSheet: zamykanie", () => {
    it("przycisk i Escape", async () => {
        // jsdom nie zna selektorów :modal i :popover-open, o które pyta komponent
        const query = vi.spyOn(document, "querySelector").mockReturnValue(null);
        await setup();
        expect(screen.getByRole("button", { name: "Close details" })).toHaveFocus();
        await click("Close details");
        fireEvent.keyDown(document, { key: "Escape" });
        fireEvent.keyDown(document, { key: "a" });
        expect(props.onClose).toHaveBeenCalledTimes(2);

        query.mockReturnValue(document.body); // otwarte okno na wierzchu samo obsługuje Escape
        fireEvent.keyDown(document, { key: "Escape" });
        expect(props.onClose).toHaveBeenCalledTimes(2);
        query.mockRestore();
    });

    it("zgłasza koniec dopiero po swojej animacji wyjścia", async () => {
        const { rerender } = await setup();
        const sheet = screen.getByRole("dialog", { name: "Song 1" });
        finish(sheet, "Transition", "translate");
        expect(props.onExited).not.toHaveBeenCalled(); // to było wejście
        rerender(<PinSheet pinId="1" closing {...props} />);
        finish(sheet, "Transition", "opacity");
        finish(sheet.querySelector("h2")!, "Transition", "translate");
        expect(props.onExited).not.toHaveBeenCalled();
        finish(sheet, "Transition", "translate");
        expect(props.onExited).toHaveBeenCalledOnce();
    });
});

describe("PinSheet: menu", () => {
    it("cudzy pin można zgłosić, ale nie usunąć", async () => {
        vi.mocked(reportPin).mockResolvedValue(true);
        await setup();
        await click("Pin options");
        expect(screen.queryByRole("button", { name: "Delete pin" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: /Listen on Deezer/ })).toHaveAttribute("target", "_blank");
        await click("Report");

        const dialog = within(screen.getByRole("dialog", { name: "Report pin" }));
        await userEvent.click(dialog.getByRole("radio", { name: "Spam or advertising" }));
        await userEvent.click(dialog.getByRole("button", { name: "report" }));
        expect(reportPin).toHaveBeenCalledWith("1", "spam", "");
        await userEvent.click(await dialog.findByRole("button", { name: "done" }));
        expect(screen.queryByRole("dialog", { name: "Report pin" })).not.toBeInTheDocument();
    });

    it("własny pin: usunięcie z potwierdzeniem i obsługą błędu", async () => {
        vi.mocked(deletePin).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        await setup({ canDelete: true });
        await click("Pin options");
        expect(screen.queryByRole("button", { name: "Report" })).not.toBeInTheDocument();
        await click("Delete pin");
        const dialog = within(screen.getByRole("dialog", { name: "Delete this pin?" }));
        await userEvent.click(dialog.getByRole("button", { name: "Delete pin" }));
        await waitFor(() => expect(dialog.getByRole("alert")).toHaveTextContent("Couldn't delete this pin"));
        expect(props.onDeleted).not.toHaveBeenCalled();
        // komunikat pojawia się chwilę wcześniej, niż przycisk wraca z "Deleting…", więc czekamy na niego
        await userEvent.click(await dialog.findByRole("button", { name: "Delete pin" }));
        await vi.waitFor(() => expect(props.onDeleted).toHaveBeenCalledWith("1"));
    });

    it("anulowanie nie usuwa", async () => {
        await setup({ canDelete: true });
        await click("Pin options");
        await click("Delete pin");
        await click("Cancel");
        expect(deletePin).not.toHaveBeenCalled();
    });
});

describe("przeciąganie panelu w dół", () => {
    let time = 0;
    // jsdom nie liczy wysokości ani nie przechwytuje palca, więc ustawiamy to sami
    async function drag(steps: [y: number, ms: number][], end: "pointerup" | "pointercancel" = "pointerup") {
        await setup();
        const sheet = screen.getByRole("dialog", { name: "Song 1" });
        const handle = screen.getByRole("button", { name: "Close details" }).parentElement!;
        Object.defineProperty(sheet, "offsetHeight", { value: 600, configurable: true });
        handle.setPointerCapture = vi.fn();
        const fire = (type: string, clientY: number, ms: number, buttons = 1) => {
            time += ms;
            const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY, buttons, button: 0 });
            Object.defineProperties(event, {
                pointerId: { value: 1 }, isPrimary: { value: true }, timeStamp: { value: time },
            });
            act(() => { handle.dispatchEvent(event); });
        };
        fire("pointerdown", 0, 0);
        for (const [y, ms] of steps) fire("pointermove", y, ms);
        const offset = sheet.style.translate;
        fire(end, steps.at(-1)![0], 10, 0);
        return { sheet, handle, offset };
    }

    it.each([
        ["daleko (ponad 30% wysokości)", [[100, 500], [200, 500]], true],
        ["szybkie machnięcie", [[20, 20], [60, 20]], true],
        ["wolno i blisko", [[20, 200], [60, 400]], false],
        ["w górę", [[-200, 100]], false],
    ] as [string, [number, number][], boolean][])("%s", async (_name, steps, closes) => {
        await drag(steps);
        expect(props.onClose).toHaveBeenCalledTimes(closes ? 1 : 0);
    });

    it("panel podąża za palcem i wraca na miejsce", async () => {
        const { sheet, offset } = await drag([[60, 500]]);
        expect(offset).toMatch(/^0(px)? 60px$/);
        expect(sheet.style.translate).toBe("");
    });

    it("przerwany gest nie zamyka", async () => {
        await drag([[400, 500]], "pointercancel");
        expect(props.onClose).not.toHaveBeenCalled();
    });

    it("puszczenie palca nad przyciskiem nie liczy się jako kliknięcie", async () => {
        await drag([[60, 500]]);
        const button = screen.getByRole("button", { name: "Close details" });
        fireEvent.click(button);
        expect(props.onClose).not.toHaveBeenCalled();
        fireEvent.click(button); // następne kliknięcie działa normalnie
        expect(props.onClose).toHaveBeenCalledOnce();
    });
});
