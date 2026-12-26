import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { setPinLiked } from "@/src/api/pins";
import { LikeButton } from "@/src/components/molecules/LikeButton/LikeButton";
import { SegmentedControl } from "@/src/components/molecules/SegmentedControl/SegmentedControl";

vi.mock("@/src/api/pins", () => ({ setPinLiked: vi.fn() }));
const setPinLikedMock = vi.mocked(setPinLiked); // ta sama funkcja, ale z typami atrapy

describe("LikeButton", () => {
    let finish: (ok: boolean) => void;

    beforeEach(() => {
        setPinLikedMock.mockReset();
        // Sami decydujemy, kiedy "serwer" odpowie, więc widać stan przed odpowiedzią i po niej
        setPinLikedMock.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
        render(<LikeButton pinId="p1" initialLiked={false} initialCount={4} />);
    });

    const button = () => screen.getByRole("button", { name: /like/i });

    it("pokazuje lajka od razu, przed odpowiedzią serwera", async () => {
        await userEvent.click(button());
        expect(button()).toHaveAttribute("aria-pressed", "true");
        expect(button()).toHaveTextContent("5");
        expect(setPinLikedMock).toHaveBeenCalledWith("p1", true);
        await act(async () => finish(true));
    });

    it("zachowuje lajka po sukcesie", async () => {
        await userEvent.click(button());
        await act(async () => finish(true));
        expect(button()).toHaveTextContent("5");
    });

    it("cofa lajka, gdy serwer odmówi", async () => {
        await userEvent.click(button());
        await act(async () => finish(false));
        expect(button()).toHaveAttribute("aria-pressed", "false");
        expect(button()).toHaveTextContent("4");
    });

    it("ignoruje drugie kliknięcie w trakcie zapisu", async () => {
        await userEvent.click(button());
        await userEvent.click(button());
        expect(setPinLikedMock).toHaveBeenCalledTimes(1);
        await act(async () => finish(true));
    });
});

describe("SegmentedControl", () => {
    it("zaznacza bieżącą opcję i zgłasza wybór innej", async () => {
        const onChange = vi.fn();
        render(
            <SegmentedControl
                legend="Visibility"
                options={[{ value: "public", label: "Public" }, { value: "private", label: "Private" }]}
                value="public"
                onChange={onChange}
            />,
        );

        expect(screen.getByRole("radio", { name: "Public" })).toBeChecked();
        await userEvent.click(screen.getByRole("radio", { name: "Private" }));
        expect(onChange).toHaveBeenCalledWith("private");
    });
});
