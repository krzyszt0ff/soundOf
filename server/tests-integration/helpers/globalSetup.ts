import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import pg from "pg";
import { TEST_DATABASE_URL } from "./databaseUrl.js";

const MIGRATIONS_DIR = path.resolve("prisma/migrations");

async function withClient(url: string, task: (client: pg.Client) => Promise<void>) {
    const client = new pg.Client({ connectionString: url });
    await client.connect();
    try {
        await task(client);
    } finally {
        await client.end();
    }
}

// Tworzy bazę od zera i odtwarza ją z Twoich migracji, więc przy okazji sprawdza też same migracje
export default async function globalSetup() {
    const name = new URL(TEST_DATABASE_URL).pathname.slice(1);
    const adminUrl = new URL(TEST_DATABASE_URL);
    adminUrl.pathname = "/postgres"; // nie można usunąć bazy, z którą jest się połączonym

    await withClient(adminUrl.toString(), async (client) => {
        await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
        await client.query(`CREATE DATABASE "${name}"`);
    });

    await withClient(TEST_DATABASE_URL, async (client) => {
        const entries = await readdir(MIGRATIONS_DIR, { withFileTypes: true });
        const folders = entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
        for (const folder of folders) {
            await client.query(await readFile(path.join(MIGRATIONS_DIR, folder, "migration.sql"), "utf8"));
        }
    });
}
