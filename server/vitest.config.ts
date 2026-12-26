import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        environment: "node",
        include: ["tests/**/*.test.ts"],
        // Fałszywe zmienne środowiskowe: config/env.ts robi process.exit(1), gdy ich brakuje.
        // dotenv nie nadpisuje zmiennych, które już istnieją, więc testy nie użyją prawdziwego .env.
        env: {
            DATABASE_URL: "postgresql://test:test@localhost:5432/test",
            JWT_SECRET: "test-secret-only-for-unit-tests-0123456789",
            CLIENT_BASE_URL: "http://localhost:3000",
            NODE_ENV: "test",
        },
    },
});
