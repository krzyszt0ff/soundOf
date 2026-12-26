import { defineConfig } from "vitest/config";
import { TEST_DATABASE_URL } from "./tests-integration/helpers/databaseUrl.js";

export default defineConfig({
    test: {
        environment: "node",
        include: ["tests-integration/**/*.test.ts"],
        globalSetup: ["./tests-integration/helpers/globalSetup.ts"], // raz, przed wszystkimi testami
        setupFiles: ["./tests-integration/helpers/setup.ts"],        // w każdym pliku z testami
        fileParallelism: false, // pliki dzielą jedną bazę, więc muszą iść po kolei
        testTimeout: 15_000,
        env: {
            DATABASE_URL: TEST_DATABASE_URL,
            JWT_SECRET: "test-secret-only-for-integration-tests-0123456789",
            CLIENT_BASE_URL: "http://localhost:3000",
            NODE_ENV: "test",
        },
    },
});
