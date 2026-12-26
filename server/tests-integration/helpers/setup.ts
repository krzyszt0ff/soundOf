import { afterAll, beforeEach } from "vitest";
import { prisma } from "../../src/lib/prisma.js";

// Każdy test zaczyna z pustą bazą. CASCADE czyści też tabele zależne: piny, lajki, powiadomienia...
beforeEach(async () => {
    await prisma.$executeRaw`TRUNCATE "UserCredentials", "Artist", "Album" CASCADE`;
});

afterAll(() => prisma.$disconnect());
