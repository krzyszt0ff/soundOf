import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import type { StorageService } from "./storage.js";

export class LocalStorage implements StorageService {
    private readonly rootDir: string;
    private readonly publicBaseUrl: string;

    constructor(rootDir: string, publicBaseUrl: string) {
        this.rootDir = rootDir;
        this.publicBaseUrl = publicBaseUrl;
    }

    async save(key: string, data: Buffer, _contentType: string): Promise<string> {
        const filePath = path.join(this.rootDir, key);
        await mkdir(path.dirname(filePath), { recursive: true });
        await writeFile(filePath, data);
        return `${this.publicBaseUrl}/${key}`;
    }

    async remove(key: string): Promise<void> {
        await rm(path.join(this.rootDir, key), { force: true });
    }
}