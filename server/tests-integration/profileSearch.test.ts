import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { type TestUser, api, createUser, follow } from "./helpers/data.js";

let me: TestUser;

beforeEach(async () => {
    me = await createUser("anna");
});

async function search(query: string): Promise<string[]> {
    const { body } = await api(me, "get", `/profile/search?${query}`);
    return body.profiles.map((p: { user: { username: string } }) => p.user.username);
}

describe("wyszukiwanie profili", () => {
    it("kolejność: dokładna nazwa, początek nazwy, środek nazwy", async () => {
        // tworzone w złej kolejności; "ala_a" jest alfabetycznie przed "ola"
        for (const name of ["karola", "ola_z", "ola", "ola_a"]) await createUser(name);
        expect(await search("q=ola")).toEqual(["ola", "ola_a", "ola_z", "karola"]);
    });

    it("dokładna nazwa wygrywa z wyświetlaną nazwą, która też pasuje", async () => {
        const other = await createUser("aaa");
        await prisma.userProfile.update({ where: { id: other.id }, data: { display_name: "Ola Nowak" } });
        await createUser("ola");
        expect(await search("q=ola")).toEqual(["ola", "aaa"]);
    });

    it("ignoruje wielkość liter i szuka też w nazwie wyświetlanej", async () => {
        const jan = await createUser("jan");
        await prisma.userProfile.update({ where: { id: jan.id }, data: { display_name: "Żółty Słoń" } });
        expect(await search("q=JAN")).toEqual(["jan"]);
        expect(await search(`q=${encodeURIComponent("słoń")}`)).toEqual(["jan"]);
    });

    it("nie pokazuje mnie samej", async () => {
        expect(await search("q=anna")).toEqual([]);
    });

    it("limit obejmuje obie grupy wyników razem i nikt się nie powtarza", async () => {
        for (const name of ["ola_a", "ola_b", "karola", "mariola"]) await createUser(name);
        expect(await search("q=ola&limit=3")).toEqual(["ola_a", "ola_b", "karola"]);
    });

    it("podaje relację ze mną", async () => {
        await follow(await createUser("ola"), me);
        const { body } = await api(me, "get", "/profile/search?q=ola");
        expect(body.profiles[0]).toMatchObject({ followed_by_me: false, follows_me: true, is_me: false });
    });

    it.each(["", "q=", "q=%20%20", `q=${"a".repeat(51)}`])("złe zapytanie %# daje 400", async (query) => {
        expect((await api(me, "get", `/profile/search?${query}`)).status).toBe(400);
    });

    // CZERWONY, dopóki błąd istnieje: w SQL-owym LIKE znak _ oznacza "dowolny znak"
    it("znak _ jest zwykłą literą, a nie symbolem 'dowolny znak'", async () => {
        await createUser("jan_k");
        await createUser("janxk");
        expect(await search("q=jan_k")).toEqual(["jan_k"]);
    });
});
