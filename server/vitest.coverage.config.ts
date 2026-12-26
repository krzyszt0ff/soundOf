import { defineConfig } from "vitest/config";

// Uruchamia testy jednostkowe i integracyjne razem i liczy wspólne pokrycie
export default defineConfig({
    test: {
        projects: [
            { extends: "./vitest.config.ts", test: { name: "unit" } },
            { extends: "./vitest.integration.config.ts", test: { name: "integration" } },
        ],
        coverage: {
            enabled: true,
            reportOnFailure: true, // pokaż pokrycie także wtedy, gdy jakiś test nie przechodzi
            include: ["src/**/*.ts"],
            exclude: ["src/generated/**", "src/types/**"], // kod Prismy i same typy
            reporter: ["text", "html"],                     // html: otwórz coverage/index.html
        },
    },
});
