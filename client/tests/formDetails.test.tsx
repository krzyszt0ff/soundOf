import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchDropXpPreview, fetchRecentTracks, searchTracks, type TrackResult } from "@/src/api/music";
import { updateProfile, uploadAvatar } from "@/src/api/profile";
import { AvatarEditor } from "@/src/components/molecules/AvatarEditor/AvatarEditor";
import { AvatarUpload } from "@/src/components/molecules/AvatarUpload/AvatarUpload";
import { BottomSheet } from "@/src/components/molecules/BottomSheet/BottomSheet";
import { ConfirmDialog } from "@/src/components/molecules/ConfirmDialog/ConfirmDialog";
import { TrackRow } from "@/src/components/molecules/TrackRow/TrackRow";
import { DropPinForm } from "@/src/components/organisms/DropPinForm/DropPinForm";
import { EditProfileForm } from "@/src/components/organisms/EditProfileForm/EditProfileForm";
import { TrackSearch } from "@/src/components/organisms/TrackSearch/TrackSearch";
import { installBrowserFakes } from "./helpers/browser";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn(), replace: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("next/dynamic", () => ({ default: () => () => null }));
vi.mock("@/src/api/music", () => ({ searchTracks: vi.fn(), fetchRecentTracks: vi.fn(), fetchDropXpPreview: vi.fn() }));
vi.mock("@/src/api/profile", () => ({ updateProfile: vi.fn(), uploadAvatar: vi.fn(), removeAvatar: vi.fn() }));

const track = (deezerId: number): TrackResult => ({
    deezerId, title: `Song ${deezerId}`, artist: "A", album: "B", coverSmall: "s.jpg", coverMedium: "m.jpg", durationS: 1,
});
const png = new File(["x"], "a.png", { type: "image/png" });

beforeEach(() => {
    vi.resetAllMocks();
    installBrowserFakes();
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    vi.mocked(fetchRecentTracks).mockResolvedValue([track(1), track(2)]);
    vi.mocked(searchTracks).mockResolvedValue([]);
});

describe("TrackSearch: klawiatura i mysz", () => {
    const input = () => screen.getByRole("combobox");
    const active = () => screen.getAllByRole("option").findIndex((o) => o.getAttribute("aria-selected") === "true");
    beforeEach(async () => {
        render(<TrackSearch onSelect={vi.fn()} />);
        await userEvent.click(input());
        await screen.findAllByRole("option");
    });

    it("strzałka w górę zaczyna od końca, a mysz przejmuje zaznaczenie", async () => {
        await userEvent.keyboard("{ArrowUp}");
        expect(active()).toBe(1);
        await userEvent.keyboard("{ArrowUp}");
        expect(active()).toBe(0);
        fireEvent.mouseMove(screen.getAllByRole("option")[1]);
        expect(active()).toBe(1);
    });

    it("strzałka w dół otwiera zamkniętą listę", async () => {
        await userEvent.keyboard("{Escape}{Escape}");
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
        await userEvent.keyboard("{ArrowDown}");
        expect(screen.getByRole("listbox", { name: "Your recent songs" })).toBeInTheDocument();
    });

    it("wyjście z pola zamyka listę", async () => {
        await userEvent.tab();
        expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    });
});

describe("DropPinForm: zmiana utworu", () => {
    it("wraca do wyszukiwarki, a błąd podglądu XP nie przeszkadza", async () => {
        vi.mocked(fetchDropXpPreview).mockRejectedValue(new Error());
        render(<DropPinForm initialCenter={[53, 23]} />);
        expect(screen.getByRole("status")).toHaveTextContent("posting niche artists earns you more XP");
        await userEvent.click(screen.getByRole("combobox"));
        await userEvent.click(await screen.findByRole("option", { name: /Song 1/ }));
        expect(screen.getByRole("button", { name: "drop" })).toBeEnabled();
        await waitFor(() => expect(screen.getByRole("status")).toBeEmptyDOMElement());
        await userEvent.click(screen.getByRole("button", { name: "Change song" }));
        expect(screen.getByRole("combobox")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "drop" })).toBeDisabled();
    });
});

describe("EditProfileForm: avatar", () => {
    const setup = () => render(
        <EditProfileForm initial={{ displayName: "Jan", username: "jan", bio: "", avatarUrl: null }} />,
    );
    const save = () => userEvent.click(screen.getByRole("button", { name: "save changes" }));

    it("wysyła nowe zdjęcie po zapisaniu pól", async () => {
        vi.mocked(updateProfile).mockResolvedValue({ ok: true });
        vi.mocked(uploadAvatar).mockResolvedValueOnce({ ok: false, error: "File too large" }).mockResolvedValueOnce({ ok: true });
        const { container } = setup();
        await userEvent.upload(container.querySelector<HTMLInputElement>('input[type="file"]')!, png);
        await save();
        expect(await screen.findByRole("alert")).toHaveTextContent("File too large");
        expect(router.push).not.toHaveBeenCalled();
        await vi.waitFor(() => expect(screen.getByRole("button", { name: "save changes" })).toBeEnabled());
        await save();
        expect(router.push).toHaveBeenCalledWith("/profile");
    });

    it("zmiana nazw i błąd opisu", async () => {
        vi.mocked(updateProfile).mockResolvedValue({ ok: false, error: "Ogólny", fieldErrors: { bio: "Too long" } });
        setup();
        await userEvent.type(screen.getByLabelText("Display name"), "ek");
        await userEvent.type(screen.getByLabelText("Username"), "_1");
        await save();
        expect(updateProfile).toHaveBeenCalledWith({ displayName: "Janek", username: "jan_1", bio: "" });
        expect(await screen.findByText("Too long")).toBeInTheDocument();
        expect(screen.getByLabelText("Bio")).toBeInvalid();
        expect(screen.getByRole("alert")).toHaveTextContent("Ogólny");
    });
});

describe("drobne komponenty", () => {
    it("ołówek i przycisk Upload otwierają wybór pliku", async () => {
        const open = vi.spyOn(HTMLInputElement.prototype, "click").mockImplementation(() => {});
        render(<AvatarEditor currentUrl={null} change={{ kind: "keep" }} onChange={vi.fn()} />);
        await userEvent.click(screen.getByRole("button", { name: "Add profile picture" }));
        render(<AvatarUpload onFileChange={vi.fn()} />);
        await userEvent.click(screen.getByRole("button", { name: "Upload" }));
        expect(open).toHaveBeenCalledTimes(2);
        open.mockRestore();
    });

    it("BottomSheet zamyka się przyciskiem i propsem open", async () => {
        const onClose = vi.fn();
        const { rerender } = render(<BottomSheet open onClose={onClose} label="Panel">treść</BottomSheet>);
        await userEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(1);
        rerender(<BottomSheet open={false} onClose={onClose} label="Panel">treść</BottomSheet>);
        rerender(<BottomSheet open onClose={onClose} label="Panel">treść</BottomSheet>);
        expect(screen.getByRole("dialog", { name: "Panel" })).toBeInTheDocument();
        rerender(<BottomSheet open={false} onClose={onClose} label="Panel">treść</BottomSheet>);
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("ConfirmDialog w trakcie pracy nie daje się zamknąć klawiszem Escape", () => {
        const props = { open: true, title: "Pewne?", confirmLabel: "Tak", onConfirm: vi.fn(), onCancel: vi.fn() };
        const { rerender } = render(<ConfirmDialog {...props} pending tone="default" />);
        const escape = () => {
            const event = new Event("cancel", { cancelable: true }); // to wysyła przeglądarka po Escape
            act(() => { screen.getByRole("dialog").dispatchEvent(event); });
            return event.defaultPrevented;
        };
        expect(escape()).toBe(true);
        rerender(<ConfirmDialog {...props} />);
        expect(escape()).toBe(false);
    });

    it("TrackRow wybiera okładkę do rozmiaru", () => {
        const { container, rerender } = render(<TrackRow track={track(1)} />);
        expect(container.querySelector("img")).toHaveAttribute("src", "s.jpg");
        rerender(<TrackRow track={track(1)} size="lg" />);
        expect(container.querySelector("img")).toHaveAttribute("src", "m.jpg");
    });
});
