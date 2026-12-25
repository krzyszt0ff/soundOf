import { Request, Response } from "express";
import * as z from 'zod';
import bcrypt from "bcrypt";
import { credentialsSchema } from "../schemas/credentialsSchema.js";
import { deleteAccountSchema, loginSchema } from "../schemas/loginSchema.js";
import { prisma } from "../lib/prisma.js";
import { userRoleOptions } from "../enums.js"
import jwt from "jsonwebtoken";
import { env } from '../config/env.js';
import { Prisma } from "../generated/prisma/client.js";
import { authCookieOptions } from "../config/cookies.js";
import { storage } from "../services/storage/index.js";
import rateLimit from "express-rate-limit";

const SALT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync("dummy", SALT_ROUNDS);

export async function register(req : Request, res : Response) {
    const result = credentialsSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { email, username, password } = result.data;

    try {
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

        const newUser = await prisma.userCredentials.create({
            data: {
                email: email,
                username: username,
                password_hash: passwordHash,
                user_role: userRoleOptions.USER,
                profile: { create: {} }
            }
        });

        //automatically logs user in after registration
        const token = jwt.sign({ id: newUser.id, role: newUser.user_role }, env.JWT_SECRET, { expiresIn: '1h' });

        res.cookie('token', token, {
            ...authCookieOptions,
            maxAge: 60 * 60 * 1000 * 24 * 7,
        });

        return res.status(201).json({
            success: true,
            userId: newUser.id,
        });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            return res.status(409).json({ success: false, error: "Email or username already taken" });
        }
        console.error("Register error:", err);
        return res.status(500).json({
            success: false,
            error: "Database error occurred"
        });
    }
}

export async function login(req : Request, res : Response) { 
    const result = loginSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error),
        });
    }

    const { identifier, password } = result.data;

    try {
        const user = await prisma.userCredentials.findFirst({
            where: {
                OR: [{ email: identifier }, { username: identifier }]
            }
        }) 

        const isMatch = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
        if (!user || !isMatch) return res.status(401).json({ success: false, error: "Invalid credentials" });

        const token = jwt.sign({ id: user.id, role: user.user_role }, env.JWT_SECRET, { expiresIn: '1h' });

        res.cookie('token', token, {
            ...authCookieOptions,
            maxAge: 60 * 60 * 1000 * 24 * 7,
        });

        return res.status(200).json({
            success: true
        })
    } catch (err) {
        console.error("Login error:", err);
        return res.status(500).json({ 
            success: false, 
            error: 'Error logging in'
        });
    }
}

export function logout(req: Request, res: Response) {
    res.clearCookie('token', authCookieOptions);
    return res.status(200).json({ success: true });
}

export const deleteAccountLimiter = rateLimit({
    windowMs: 15 * 60_000,
    limit: 5,
    skipSuccessfulRequests: true,
    message: { success: false, error: "Too many attempts, try again later" },
});

export async function deleteAccount(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = deleteAccountSchema.safeParse(req.body ?? {});
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    try {
        const credentials = await prisma.userCredentials.findUnique({
            where: { id: userId },
            select: { password_hash: true, profile: { select: { avatar_key: true } } },
        });
        if (!credentials) {
            return res.status(404).json({ success: false, error: "Account not found" });
        }

        const isMatch = await bcrypt.compare(result.data.password, credentials.password_hash);
        if (!isMatch) {
            return res.status(403).json({
                success: false,
                error: { formErrors: [], fieldErrors: { password: ["Incorrect password"] } },
            });
        }

        await prisma.userCredentials.delete({ where: { id: userId } });

        if (credentials.profile?.avatar_key) {
            await storage.remove(credentials.profile.avatar_key).catch((err) => {
                console.error("Avatar cleanup failed:", err);
            });
        }

        res.clearCookie("token", authCookieOptions);
        return res.status(204).send();
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return res.status(404).json({ success: false, error: "Account not found" });
        }
        console.error("Delete account error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}