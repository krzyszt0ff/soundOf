import * as z from 'zod';
import { usernameSchema } from './credentialsSchema.js';

const optionalText = (max: number) =>
    z.string().trim().max(max).nullable().transform((v) => (v === "" ? null : v));

export const profileSchema = z.object({
    display_name: optionalText(32),
    bio: optionalText(200),
    username: usernameSchema,
})

export const profileIdSchema = z.object({
    profile_id: z.union([z.literal("me"), z.uuid()]),
})

export const followParamsSchema = z.object({
    profile_id: z.uuid(),                                
});

export const paginationQuerySchema = z.object({
    limit: z.coerce.number().int().min(1).max(100).default(50),
    offset: z.coerce.number().int().min(0).default(0),
});

export const searchProfileSchema = z.object({
    q: z.string().trim().min(1).max(50),
    limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const usernameParamsSchema = z.object({
    username: usernameSchema,
});

export const updateProfileSchema = profileSchema.partial();