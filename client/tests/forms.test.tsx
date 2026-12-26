import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { deleteAccount, register } from "@/src/api/auth";
import type { PinComment } from "@/src/api/comments";
import { fetchDropXpPreview } from "@/src/api/music";
import { createPin, reportPin } from "@/src/api/pins";
import { removeAvatar, updateProfile, uploadAvatar } from "@/src/api/profile";
import { ReportForm } from "@/src/components/molecules/ReportForm/ReportForm";
import { CommentsPanel } from "@/src/components/organisms/CommentsPanel/CommentsPanel";
import { DropPinForm } from "@/src/components/organisms/DropPinForm/DropPinForm";
import { EditProfileForm } from "@/src/components/organisms/EditProfileForm/EditProfileForm";
import { RegisterForm } from "@/src/components/organisms/RegisterForm/RegisterForm";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/src/api/auth", () => ({ register: vi.fn(), deleteAccount: vi.fn() }));
vi.mock("@/src/api/profile", () => ({ updateProfile: vi.fn(), uploadAvatar: vi.fn(), removeAvatar: vi.fn() }));
vi.mock("@/src/api/music", () => ({ fetchDropXpPreview: vi.fn() }));
// importOriginal zachowuje prawdziwe stałe (REPORT_REASONS), a podmieniamy tylko zapytania
vi.mock("@/src/api/pins", async (importOriginal) => ({
    ...(await importOriginal<typeof import("@/src/api/pins")>()), createPin: vi.fn(), reportPin: vi.fn(),
}));
// Mapa i wyszukiwarka mają własne testy, więc tu zastępują je proste przyciski
vi.mock("@/src/components/organisms/Map/LocationPickerLoader", () => ({
    LocationPickerLoader: ({ onCenterChange }: { onCenterChange: (c: [number, number]) => void }) => (
        <button type="button" onClick={() => onCenterChange([50.123456789, 20])}>move map</button>
    ),
}));
vi.mock("@/src/components/organisms/TrackSearch/TrackSearch", () => ({
    TrackSearch: ({ onSelect }: { onSelect: (t: object) => void }) => (
        <button type="button" onClick={() => onSelect({ deezerId: 7, title: "Song", artist: "Artist" })}>pick song</button>
    ),
}));

const png = new File(["x"], "a.png", { type: "image/png" });
const click = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
    vi.resetAllMocks();
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    // jsdom nie obsługuje w pełni okien <dialog>
    HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };
});

describe("RegisterForm", () => {
    async function fill(repeat = "haslo1234") {
        await userEvent.type(screen.getByLabelText("Username"), "jan");
        await userEvent.type(screen.getByLabelText("E-mail"), "jan@test.pl");
        await userEvent.type(screen.getByLabelText("Password"), "haslo1234");
        await userEvent.type(screen.getByLabelText("Repeat password"), repeat);
        await click("Next");
    }

    it("różne hasła: błąd bez pytania serwera, wpisane dane zostają", async () => {
        render(<RegisterForm />);
        await fill("inne12345");
        await waitFor(() => expect(screen.getByLabelText("Repeat password")).toHaveAccessibleDescription("Passwords don't match"));
        expect(screen.getByLabelText("Username")).toHaveValue("jan");
        expect(register).not.toHaveBeenCalled();
    });

    it("pokazuje błędy serwera przy właściwych polach", async () => {
        vi.mocked(register).mockResolvedValue({ ok: false, error: null, fieldErrors: { email: "Bad email" } });
        render(<RegisterForm />);
        await fill();
        await waitFor(() => expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription("Bad email"));
        expect(router.push).not.toHaveBeenCalled();
    });

    it("po rejestracji wysyła avatar, a jego błąd nie blokuje wejścia", async () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        vi.mocked(register).mockResolvedValue({ ok: true });
        vi.mocked(uploadAvatar).mockResolvedValue({ ok: false, error: "too big" });
        const { container } = render(<RegisterForm />);
        await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, png);
        await fill();
        expect(register).toHaveBeenCalledWith({ username: "jan", email: "jan@test.pl", password: "haslo1234" });
        expect(uploadAvatar).toHaveBeenCalledWith(png);
        expect(router.push).toHaveBeenCalledWith("/");
        warn.mockRestore();
    });
});

describe("DropPinForm", () => {
    beforeEach(() => {
        vi.mocked(fetchDropXpPreview).mockResolvedValue({ nicheScore: 0.7, xp: 37, status: "ok" });
        render(<DropPinForm initialCenter={[53, 23]} />);
    });

    it("bez utworu nie da się wysłać", () => {
        expect(screen.getByRole("button", { name: "drop" })).toBeDisabled();
    });

    it("wysyła wszystkie dane i przechodzi do nowego pina", async () => {
        vi.mocked(createPin).mockResolvedValue({ ok: true, pinId: "p1" });
        await click("pick song");
        await click("move map");
        await userEvent.type(screen.getByLabelText(/description/), "hej");
        await userEvent.click(screen.getByRole("radio", { name: "friends" }));
        // userEvent nie umie przesuwać suwaka, więc wywołujemy samo zdarzenie
        fireEvent.change(screen.getByLabelText("pin color"), { target: { value: "200" } });
        expect(screen.getByText("3/500")).toBeInTheDocument();
        expect(screen.getByText("Only people you follow who also follow you back")).toBeInTheDocument();

        await click("drop");
        expect(createPin).toHaveBeenCalledWith({
            deezerTrackId: 7, lat: 50.123456789, lon: 20, description: "hej", visibility: "friends", hue: 200,
        });
        expect(router.push).toHaveBeenCalledWith("/?pin=p1&lat=50.12346&lng=20.00000");
    });

    it("po błędzie pokazuje komunikat i zachowuje formularz", async () => {
        vi.mocked(createPin).mockResolvedValue({ ok: false, error: "Music provider unavailable" });
        await click("pick song");
        await userEvent.type(screen.getByLabelText(/description/), "hej");
        await click("drop");
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Music provider unavailable"));
        expect(screen.getByLabelText(/description/)).toHaveValue("hej");
        expect(router.push).not.toHaveBeenCalled();
    });

    it.each([
        [{ nicheScore: 0.7, xp: 37, status: "ok" }, "+37 XP · underground artist"],
        [{ nicheScore: 0.4, xp: 0, status: "already_earned" }, "niche artist · XP already earned"],
        [{ nicheScore: 0.1, xp: 0, status: "daily_limit" }, "mainstream artist · daily XP limit hit"],
    ] as const)("podpowiedź XP dla %o", async (preview, text) => {
        vi.mocked(fetchDropXpPreview).mockResolvedValue(preview);
        await click("pick song");
        await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(text));
    });
});

describe("EditProfileForm", () => {
    const initial = { displayName: "Jan", username: "jan", bio: "hej", avatarUrl: "old.webp" };
    const save = () => screen.getByRole("button", { name: "save changes" });
    const setup = () => render(<EditProfileForm initial={initial} />);

    it("zapis jest aktywny tylko wtedy, gdy coś się zmieniło", async () => {
        setup();
        expect(save()).toBeDisabled();
        await userEvent.type(screen.getByLabelText("Bio"), "!");
        expect(save()).toBeEnabled();
        await userEvent.type(screen.getByLabelText("Bio"), "{Backspace}");
        expect(save()).toBeDisabled();
    });

    it("zapisuje pola i wraca do profilu, nie ruszając avatara", async () => {
        vi.mocked(updateProfile).mockResolvedValue({ ok: true });
        setup();
        await userEvent.type(screen.getByLabelText("Bio"), "!");
        await userEvent.click(save());
        expect(updateProfile).toHaveBeenCalledWith({ displayName: "Jan", username: "jan", bio: "hej!" });
        expect(uploadAvatar).not.toHaveBeenCalled();
        expect(removeAvatar).not.toHaveBeenCalled();
        expect(router.push).toHaveBeenCalledWith("/profile");
    });

    it("zajęta nazwa: błąd przy polu, a avatar nie jest wysyłany", async () => {
        vi.mocked(updateProfile).mockResolvedValue({ ok: false, error: null, fieldErrors: { username: "Taken" } });
        const { container } = setup();
        await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, png);
        await userEvent.click(save());
        await waitFor(() => expect(screen.getByLabelText("Username")).toHaveAccessibleDescription("Taken"));
        expect(uploadAvatar).not.toHaveBeenCalled();
    });

    it("nieudane usunięcie zdjęcia zostawia użytkownika w formularzu", async () => {
        vi.mocked(updateProfile).mockResolvedValue({ ok: true });
        vi.mocked(removeAvatar).mockResolvedValue(false);
        setup();
        await click("remove photo");
        await userEvent.click(save());
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Couldn't remove your photo"));
        expect(router.push).not.toHaveBeenCalled();
    });

    describe("usuwanie konta", () => {
        const password = () => screen.getByLabelText("Password");

        it("wymaga hasła i pokazuje, że jest złe", async () => {
            vi.mocked(deleteAccount).mockResolvedValue({ ok: false, error: null, passwordError: "Incorrect password" });
            setup();
            await click("Delete account");
            expect(password()).toHaveFocus();
            expect(screen.getByRole("button", { name: "Delete my account" })).toBeDisabled();

            await userEvent.type(password(), "zle");
            await click("Delete my account");
            await waitFor(() => expect(password()).toHaveAccessibleDescription("Incorrect password"));
            expect(router.replace).not.toHaveBeenCalled();
        });

        it("po sukcesie przechodzi do logowania", async () => {
            vi.mocked(deleteAccount).mockResolvedValue({ ok: true });
            setup();
            await click("Delete account");
            await userEvent.type(password(), "haslo1234");
            await click("Delete my account");
            expect(deleteAccount).toHaveBeenCalledWith("haslo1234");
            expect(router.replace).toHaveBeenCalledWith("/auth");
        });

        it("anulowanie czyści wpisane hasło", async () => {
            setup();
            await click("Delete account");
            await userEvent.type(password(), "haslo1234");
            await click("Cancel");
            await click("Delete account");
            expect(password()).toHaveValue("");
            expect(deleteAccount).not.toHaveBeenCalled();
        });
    });
});

describe("ReportForm", () => {
    const onReported = vi.fn();
    beforeEach(() => {
        render(<ReportForm pinId="p1" onCancel={vi.fn()} onReported={onReported} />);
    });

    it("wymaga powodu i wysyła zgłoszenie", async () => {
        vi.mocked(reportPin).mockResolvedValue(true);
        expect(screen.getByRole("button", { name: "report" })).toBeDisabled();
        await userEvent.click(screen.getByRole("radio", { name: "Spam or advertising" }));
        await userEvent.type(screen.getByLabelText(/Details/), "  reklama  ");
        await click("report");
        expect(reportPin).toHaveBeenCalledWith("p1", "spam", "reklama");
        expect(onReported).toHaveBeenCalledOnce();
    });

    it("po błędzie pozwala spróbować ponownie", async () => {
        vi.mocked(reportPin).mockResolvedValue(false);
        await userEvent.click(screen.getByRole("radio", { name: "Something else" }));
        await click("report");
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Couldn't send the report"));
        await waitFor(() => expect(screen.getByRole("button", { name: "report" })).toBeEnabled());
        expect(onReported).not.toHaveBeenCalled();
    });
});

describe("CommentsPanel", () => {
    const comment = (id: string, text: string, canDelete = false): PinComment => ({
        id, text, canDelete, publishedAt: "2026-01-01T12:00:00Z",
        author: { username: "ola", displayName: null, avatarUrl: null },
    });
    const onAdd = vi.fn<(text: string) => Promise<string | null>>();
    const onRemove = vi.fn<(id: string) => Promise<boolean>>();
    const setup = (comments: PinComment[] = []) =>
        render(<CommentsPanel status="ready" comments={comments} onAdd={onAdd} onRemove={onRemove} />);
    const input = () => screen.getByLabelText("Write a comment");

    it("wysyła przycięty tekst i czyści pole", async () => {
        onAdd.mockResolvedValue(null); // null oznacza brak błędu
        setup();
        await userEvent.type(input(), "  super {Enter}");
        expect(onAdd).toHaveBeenCalledWith("super");
        await waitFor(() => expect(input()).toHaveValue(""));
    });

    it("nie wysyła samych spacji", async () => {
        setup();
        await userEvent.type(input(), "   {Enter}");
        expect(onAdd).not.toHaveBeenCalled();
    });

    it("po błędzie zachowuje tekst", async () => {
        onAdd.mockResolvedValue("Couldn't reach the server");
        setup();
        await userEvent.type(input(), "super{Enter}");
        await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Couldn't reach the server"));
        expect(input()).toHaveValue("super");
    });

    it("sortuje, a kosz pokazuje tylko przy komentarzach do usunięcia", async () => {
        onRemove.mockResolvedValue(true);
        setup([comment("1", "pierwszy"), comment("2", "drugi", true)]);
        const texts = () => screen.getAllByRole("listitem").map((li) => li.textContent?.match(/pierwszy|drugi/)?.[0]);
        expect(texts()).toEqual(["pierwszy", "drugi"]);
        await userEvent.selectOptions(screen.getByLabelText("sort"), "newest");
        expect(texts()).toEqual(["drugi", "pierwszy"]);

        await act(async () => screen.getByRole("button", { name: "Delete comment" }).click());
        expect(onRemove).toHaveBeenCalledWith("2");
    });
});
