import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AvatarEditor, type AvatarChange } from "@/src/components/molecules/AvatarEditor/AvatarEditor";
import { AvatarUpload } from "@/src/components/molecules/AvatarUpload/AvatarUpload";

// applyAccept: false, bo atrybut accept to tylko podpowiedź i użytkownik może go obejść
const user = userEvent.setup({ applyAccept: false });
const png = new File(["x"], "a.png", { type: "image/png" });
const gif = new File(["x"], "a.gif", { type: "image/gif" });

beforeEach(() => {
    // jsdom nie tworzy podglądów plików
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:preview-${++n}`);
    URL.revokeObjectURL = vi.fn();
});

const fileInput = (container: HTMLElement) => container.querySelector<HTMLInputElement>('input[type="file"]')!;

describe("AvatarEditor", () => {
    const onChange = vi.fn();
    beforeEach(() => onChange.mockReset());

    // AvatarEditor nie trzyma wyboru u siebie, więc test potrzebuje rodzica ze stanem
    function Parent({ currentUrl }: { currentUrl: string | null }) {
        const [change, setChange] = useState<AvatarChange>({ kind: "keep" });
        return (
            <AvatarEditor
                currentUrl={currentUrl}
                change={change}
                onChange={(next) => { onChange(next); setChange(next); }}
            />
        );
    }
    const picture = () => screen.queryByRole("img", { name: "Profile picture" });

    it("pokazuje podgląd nowego zdjęcia, a undo przywraca stare", async () => {
        const { container } = render(<Parent currentUrl="old.webp" />);
        await user.upload(fileInput(container), png);
        expect(onChange).toHaveBeenLastCalledWith({ kind: "replace", file: png });
        expect(picture()).toHaveAttribute("src", "blob:preview-1");

        await user.click(screen.getByRole("button", { name: "undo" }));
        expect(onChange).toHaveBeenLastCalledWith({ kind: "keep" });
        expect(picture()).toHaveAttribute("src", "old.webp");
    });

    it("usuwa zdjęcie", async () => {
        render(<Parent currentUrl="old.webp" />);
        await user.click(screen.getByRole("button", { name: "remove photo" }));
        expect(onChange).toHaveBeenLastCalledWith({ kind: "remove" });
        expect(screen.getByRole("button", { name: "Add profile picture" })).toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "remove photo" })).not.toBeInTheDocument();
    });

    it("odrzuca zły typ pliku", async () => {
        const { container } = render(<Parent currentUrl={null} />);
        await user.upload(fileInput(container), gif);
        expect(screen.getByRole("alert")).toHaveTextContent("Only JPG, PNG or WebP");
        expect(onChange).not.toHaveBeenCalled();
    });

    it("zwalnia pamięć po starym podglądzie", async () => {
        const { container, unmount } = render(<Parent currentUrl={null} />);
        await user.upload(fileInput(container), png);
        await user.upload(fileInput(container), png);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-1");
        unmount();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:preview-2");
    });
});

describe("AvatarUpload (rejestracja)", () => {
    it("przekazuje wybrany plik i pokazuje podgląd", async () => {
        const onFileChange = vi.fn();
        const { container } = render(<AvatarUpload onFileChange={onFileChange} />);
        await user.upload(fileInput(container), png);
        expect(onFileChange).toHaveBeenCalledWith(png);
        expect(screen.getByRole("img", { name: /Preview/ })).toHaveAttribute("src", "blob:preview-1");
    });

    // CZERWONY, dopóki błąd istnieje: komponent woła validateImage, ale ignoruje wynik
    it("odrzuca zły typ pliku", async () => {
        const onFileChange = vi.fn();
        const { container } = render(<AvatarUpload onFileChange={onFileChange} />);
        await user.upload(fileInput(container), gif);
        expect(onFileChange).not.toHaveBeenCalled();
        expect(screen.getByRole("alert")).toHaveTextContent("Only JPG, PNG or WebP");
    });
});
