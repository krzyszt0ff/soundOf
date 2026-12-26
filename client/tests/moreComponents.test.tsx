import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { login } from "@/src/api/auth";
import { setFollowing } from "@/src/api/profile";
import { Field } from "@/src/components/molecules/Field/Field";
import { FollowButton } from "@/src/components/molecules/FollowButton/FollowButton";
import { LevelBar } from "@/src/components/molecules/LevelBar/LevelBar";
import { LoginForm } from "@/src/components/organisms/LoginForm/LoginForm";
import { FollowRelationsProvider } from "@/src/components/providers/FollowRelationsProvider";

const { router } = vi.hoisted(() => ({ router: { push: vi.fn(), refresh: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/src/api/auth", () => ({ login: vi.fn() }));
vi.mock("@/src/api/profile", () => ({ setFollowing: vi.fn() }));

const loginMock = vi.mocked(login);
const setFollowingMock = vi.mocked(setFollowing);

beforeEach(() => {
    vi.resetAllMocks();
});

describe("LevelBar", () => {
    it("pokazuje brakujące XP i postęp", () => {
        const { container } = render(<LevelBar level={{ level: 2, xp: 125, levelStart: 50, nextLevelAt: 200 }} />);
        expect(screen.getByText("level 2")).toBeInTheDocument();
        expect(screen.getByText("75 XP to level 3")).toBeInTheDocument();
        // Pasek jest ukryty dla czytników ekranu, więc nie znajdzie go getByRole
        const fill = container.querySelector<HTMLElement>("[aria-hidden] > div");
        expect(fill?.style.inlineSize).toBe("50%"); // 75 ze 150 XP tego poziomu
    });
});

describe("Field", () => {
    it("łączy etykietę z polem", () => {
        render(<Field label="E-mail" name="email" />);
        // getByLabelText znajdzie pole tylko wtedy, gdy htmlFor i id się zgadzają
        expect(screen.getByLabelText("E-mail")).toHaveAttribute("name", "email");
        expect(screen.getByLabelText("E-mail")).not.toHaveAttribute("aria-invalid");
    });

    it("łączy błąd z polem, żeby czytnik ekranu go przeczytał", () => {
        render(<Field label="E-mail" error="Bad email" />);
        expect(screen.getByLabelText("E-mail")).toBeInvalid();
        expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription("Bad email");
    });
});

describe("FollowButton", () => {
    const button = () => screen.getByRole("button");

    it.each([
        [{ followedByMe: false, followsMe: false }, "follow"],
        [{ followedByMe: false, followsMe: true }, "follow"],
        [{ followedByMe: true, followsMe: false }, "following"],
        [{ followedByMe: true, followsMe: true }, "friends"],
    ])("%o daje stan %s", (initial, state) => {
        render(<FollowButton profileId="1" username="ola" initial={initial} />);
        expect(button()).toHaveAttribute("data-state", state);
    });

    it("zmienia stan od razu i zostaje przy nim po sukcesie", async () => {
        let finish!: (ok: boolean) => void;
        setFollowingMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
        render(<FollowButton profileId="1" username="ola" initial={{ followedByMe: false, followsMe: true }} refreshAfterChange />);

        await userEvent.click(button());
        expect(button()).toHaveAccessibleName("Unfollow ola"); // serwer jeszcze nie odpowiedział
        expect(router.refresh).not.toHaveBeenCalled();

        await act(async () => finish(true));
        expect(button()).toHaveAttribute("data-state", "friends");
        expect(setFollowingMock).toHaveBeenCalledWith("1", true);
        expect(router.refresh).toHaveBeenCalledOnce();
    });

    it("cofa zmianę, gdy serwer odmówi", async () => {
        setFollowingMock.mockResolvedValue(false);
        render(<FollowButton profileId="1" username="ola" initial={{ followedByMe: false, followsMe: false }} />);
        await userEvent.click(button());
        await waitFor(() => expect(button()).toHaveAttribute("data-state", "follow"));
    });

    it("dwa przyciski tej samej osoby w providerze zmieniają się razem", async () => {
        setFollowingMock.mockResolvedValue(true);
        const initial = { followedByMe: false, followsMe: false };
        render(
            <FollowRelationsProvider initial={{ "1": initial }}>
                <FollowButton profileId="1" username="ola" initial={initial} />
                <FollowButton profileId="1" username="ola" initial={initial} />
            </FollowRelationsProvider>,
        );
        await userEvent.click(screen.getAllByRole("button")[0]);
        await waitFor(() => {
            for (const b of screen.getAllByRole("button")) expect(b).toHaveAttribute("data-state", "following");
        });
    });
});

describe("LoginForm", () => {
    async function submit() {
        await userEvent.type(screen.getByLabelText("Username or E-mail"), "jan");
        await userEvent.type(screen.getByLabelText("Password"), "haslo1234");
        await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    }

    it("po sukcesie przechodzi na stronę główną", async () => {
        loginMock.mockResolvedValue({ ok: true });
        render(<LoginForm />);
        await submit();
        expect(loginMock).toHaveBeenCalledWith({ identifier: "jan", password: "haslo1234" });
        expect(router.push).toHaveBeenCalledWith("/");
    });

    it("po błędzie pokazuje komunikat, zachowuje login i czyści hasło", async () => {
        loginMock.mockResolvedValue({ ok: false, error: "Invalid credentials" });
        render(<LoginForm />);
        await submit();
        expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
        expect(screen.getByLabelText("Username or E-mail")).toHaveValue("jan");
        expect(screen.getByLabelText("Password")).toHaveValue("");
        expect(router.push).not.toHaveBeenCalled();
    });

    it("blokuje przycisk w trakcie wysyłania", async () => {
        let finish!: (result: { ok: true }) => void;
        loginMock.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
        render(<LoginForm />);
        await submit();
        expect(screen.getByRole("button", { name: "Signing in..." })).toBeDisabled();
        await act(async () => finish({ ok: true }));
        expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
    });
});
