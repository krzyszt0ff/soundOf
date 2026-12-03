import path from "node:path";
import { env } from "../../config/env.js";
import { LocalStorage } from "./localStorage.js";
import type { StorageService } from "./storage.js";

export const UPLOADS_DIR = path.resolve("uploads");

export const storage: StorageService = new LocalStorage(
    UPLOADS_DIR,
    `${env.SERVER_PUBLIC_URL}/uploads`,
);