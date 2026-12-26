import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    // ten sam skrót "@/..." co w tsconfig.json
    resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
    test: {
        environment: "jsdom", // udaje przeglądarkę: document, window, kliknięcia
        include: ["tests/**/*.test.{ts,tsx}"],
        setupFiles: ["./tests/setup.ts"],
        env: {
            NEXT_PUBLIC_SERVER_URL: "http://api.test",
            NEXT_PUBLIC_STORAGE_URL: "http://storage.test",
            NEXT_PUBLIC_CARTO_KEY: "test",
        },
    },
});
