import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchProfiles, type ProfileListItem } from "@/src/api/profile";
import type { UserSearch as UserSearchType } from "@/src/components/organisms/UserSearch/UserSearch";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/src/api/profile", () => ({ searchProfiles: vi.fn(), setFollowing: vi.fn() }));

const person = (username: string, change: Partial<ProfileListItem> = {}): ProfileListItem => ({
    id: username, username, displayName: null, avatarUrl: null, isMe: false,
    followedByMe: false, followsMe: false, ...change,
});

let UserSearch: typeof UserSearchType;
let searchMock: ReturnType<typeof vi.mocked<typeof searchProfiles>>;

beforeEach(async () => {
    // Komponent pamięta ostatni tekst w zmiennej modułu, więc każdy test importuje go od nowa
    vi.resetModules();
    ({ UserSearch } = await import("@/src/components/organisms/UserSearch/UserSearch"));
    searchMock = vi.mocked((await import("@/src/api/profile")).searchProfiles);
    searchMock.mockReset().mockResolvedValue([]);
});

const input = () => screen.getByRole("searchbox", { name: "Search people" });

describe("UserSearch", () => {
    it("pokazuje znalezione osoby z linkiem i przyciskiem", async () => {
        searchMock.mockResolvedValue([person("ola", { displayName: "Ola N." }), person("olek", { followedByMe: true })]);
        render(<UserSearch />);
        await userEvent.type(input(), "ol{Enter}");

        expect(await screen.findByRole("link", { name: /Ola N\./ })).toHaveAttribute("href", "/u/ola");
        expect(screen.getByRole("button", { name: "Follow ola" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Unfollow olek" })).toBeInTheDocument();
    });

    it("prowadzi użytkownika komunikatami", async () => {
        render(<UserSearch />);
        expect(screen.getByRole("status")).toHaveTextContent("Find people by their username or name.");
        await userEvent.type(input(), "nikt{Enter}");
        expect(await screen.findByText("Nobody found.")).toBeInTheDocument();
    });

    it("zgłasza błąd", async () => {
        searchMock.mockRejectedValue(new Error("500"));
        render(<UserSearch />);
        await userEvent.type(input(), "ola{Enter}");
        expect(await screen.findByText("Couldn't search right now. Try again.")).toBeInTheDocument();
    });

    it("pamięta wpisany tekst po powrocie na stronę", async () => {
        const { unmount } = render(<UserSearch />);
        await userEvent.type(input(), "ola");
        unmount();
        render(<UserSearch />);
        expect(input()).toHaveValue("ola");
    });
});
