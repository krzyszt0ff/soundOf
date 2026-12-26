import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/lib/prisma.js";
import { LocalStorage } from "../src/services/storage/localStorage.js";
import { app } from "./helpers/app.js";
import { type TestUser, api, createUser } from "./helpers/data.js";

// Prawdziwy zapis na dysk, ale w folderze tymczasowym, żeby nie zaśmiecać server/uploads.
// Getter jest potrzebny, bo folder powstaje dopiero w beforeAll.
const holder = vi.hoisted(() => ({ storage: undefined as unknown }));
vi.mock("../src/services/storage/index.js", () => ({
    get storage() { return holder.storage; },
}));

let dir: string;
let user: TestUser;
const file = (key: string) => path.join(dir, key);

beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "soundof-"));
    holder.storage = new LocalStorage(dir, "/uploads");
});
afterAll(() => rm(dir, { recursive: true, force: true }));
beforeEach(async () => {
    user = await createUser("jan");
});

const image = () => sharp({ create: { width: 600, height: 300, channels: 3, background: "red" } }).png().toBuffer();

const upload = (data: Buffer, contentType = "image/png") =>
    request(app).post("/api/profile/me/avatar").set("Cookie", user.cookie)
        .attach("avatar", data, { filename: "a.png", contentType });

const savedKey = async () =>
    (await prisma.userProfile.findUniqueOrThrow({ where: { id: user.id } })).avatar_key;

describe("wgrywanie avatara", () => {
    it("zmienia obraz na WebP 256x256 i zapisuje klucz w bazie", async () => {
        const res = await upload(await image());

        expect(res.status).toBe(200);
        expect(res.body.avatar_key).toMatch(new RegExp(`^avatars/${user.id}/.+\\.webp$`));
        expect(await savedKey()).toBe(res.body.avatar_key);
        const meta = await sharp(await readFile(file(res.body.avatar_key))).metadata();
        expect(meta).toMatchObject({ format: "webp", width: 256, height: 256 });
    });

    it("usuwa metadane, np. położenie GPS ze zdjęcia", async () => {
        const withExif = await sharp(await image()).jpeg()
            .withExif({ IFD0: { Copyright: "sekret" } }).toBuffer();
        expect((await sharp(withExif).metadata()).exif).toBeDefined(); // upewniamy się, że wejście je miało

        const res = await upload(withExif, "image/jpeg");
        expect((await sharp(await readFile(file(res.body.avatar_key))).metadata()).exif).toBeUndefined();
    });

    it("nowy avatar kasuje stary plik", async () => {
        const first = (await upload(await image())).body.avatar_key;
        const second = (await upload(await image())).body.avatar_key;
        expect(existsSync(file(first))).toBe(false);
        expect(existsSync(file(second))).toBe(true);
    });

    it("odrzuca niedozwolony typ pliku", async () => {
        expect((await upload(Buffer.from("GIF89a"), "image/gif")).status).toBe(400);
    });

    it("odrzuca plik, który tylko udaje obraz, i zostawia stary avatar", async () => {
        const key = (await upload(await image())).body.avatar_key;
        expect((await upload(Buffer.from("to nie jest obraz"))).status).toBe(400);
        expect(await savedKey()).toBe(key);
        expect(existsSync(file(key))).toBe(true);
    });

    it("odrzuca plik większy niż 5 MB", async () => {
        expect((await upload(Buffer.alloc(5 * 1024 * 1024 + 1))).status).toBe(413);
    });
});

describe("usuwanie", () => {
    it("DELETE avatara czyści bazę i dysk", async () => {
        const key = (await upload(await image())).body.avatar_key;
        expect((await api(user, "delete", "/profile/me/avatar")).status).toBe(204);
        expect(await savedKey()).toBeNull();
        expect(existsSync(file(key))).toBe(false);
    });

    it("usunięcie konta kasuje też plik avatara", async () => {
        const account = { username: "ola", email: "ola@test.pl", password: "haslo1234" };
        const cookie = (await request(app).post("/api/account/register").send(account)).headers["set-cookie"];
        const uploaded = await request(app).post("/api/profile/me/avatar").set("Cookie", cookie)
            .attach("avatar", await image(), { filename: "a.png", contentType: "image/png" });
        expect(existsSync(file(uploaded.body.avatar_key))).toBe(true);

        await request(app).delete("/api/account/me").set("Cookie", cookie).send({ password: account.password });
        expect(existsSync(file(uploaded.body.avatar_key))).toBe(false);
    });
});
