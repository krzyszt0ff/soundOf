import * as z from 'zod';

export const loginSchema = z.object({
    identifier: z.string().trim().toLowerCase().min(1).max(254),
    password: z.string().min(1).max(72),
});

export const deleteAccountSchema = loginSchema.pick({ password: true });