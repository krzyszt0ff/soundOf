import { z } from 'zod';

const envSchema = z.object({
    NEXT_PUBLIC_SERVER_URL: z.url(),
    NEXT_PUBLIC_STORAGE_URL: z.url(),
    NEXT_PUBLIC_CARTO_KEY: z.string(),
});

const parsed = envSchema.safeParse({
    NEXT_PUBLIC_SERVER_URL: process.env.NEXT_PUBLIC_SERVER_URL,
    NEXT_PUBLIC_STORAGE_URL: process.env.NEXT_PUBLIC_STORAGE_URL,
    NEXT_PUBLIC_CARTO_KEY: process.env.NEXT_PUBLIC_CARTO_KEY,
});

if (!parsed.success) {
    console.error("Environmental variables error!!!");
    console.error(parsed.error.format());
    throw new Error('Invalid environment variables');
}

export const env = parsed.data;