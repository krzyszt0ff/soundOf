import { env } from "@/src/config/env";

export function storageUrl(key: string | null): string | null {
    return key ? `${env.NEXT_PUBLIC_STORAGE_URL}/${key}` : null;
}