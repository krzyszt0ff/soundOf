export const TEST_DATABASE_URL =
    process.env.TEST_DATABASE_URL ?? "postgresql://test:test@localhost:5433/soundof_test";

// Bezpiecznik: testy kasują całą bazę, więc nazwa musi kończyć się na "_test"
if (!/^[a-z0-9_]+_test$/.test(new URL(TEST_DATABASE_URL).pathname.slice(1))) {
    throw new Error("Nazwa bazy testowej musi kończyć się na _test, bo testy usuwają z niej wszystkie dane");
}
