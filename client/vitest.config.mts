import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
    // ten sam skrót "@/..." co w tsconfig.json
    resolve: { alias: { "@": fileURLToPath(new URL("./", import.meta.url)) } },
    test: {
        environment: "jsdom", // udaje przeglądarkę: document, window, kliknięcia
        include: ["tests/**/*.test.{ts,tsx}"],
        testTimeout: 15_000, // domyślne 5 s bywa za krótkie na wolniejszym komputerze
        hookTimeout: 30_000, // to samo dla beforeEach i afterEach
        setupFiles: ["./tests/setup.ts"],
        // liczone tylko po dodaniu --coverage
        coverage: {
            include: ["src/**/*.{ts,tsx}", "app/**/*.{ts,tsx}", "proxy.ts"],
            exclude: ["src/types/**"],
            reporter: ["text", "html"], // html: otwórz coverage/index.html
            reportOnFailure: true,
        },
        env: {
            NEXT_PUBLIC_SERVER_URL: "http://api.test",
            NEXT_PUBLIC_STORAGE_URL: "http://storage.test",
            NEXT_PUBLIC_CARTO_KEY: "test",
        },
    },
});
