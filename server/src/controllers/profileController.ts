import { Request, Response } from "express";
import { followParamsSchema, profileIdSchema, updateProfileSchema, paginationQuerySchema, searchProfileSchema } from "../schemas/profileSchemas.js";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import { randomUUID } from "node:crypto";
import { processAvatar } from "../services/imageService.js";
import { storage } from "../services/storage/index.js";
import * as z from 'zod';

const profileSelect = {
    avatar_key: true,
    display_name: true,
    user: { select: { username: true } },
    bio: true,
    _count: { select: { followers: true, following: true, pins: true } }
} satisfies Prisma.UserProfileSelect;

const miniProfileSelect = {
    id: true,
    display_name: true,
    avatar_key: true,
    user: { select: { username: true } },
} satisfies Prisma.UserProfileSelect;

function relatedProfileSelect(viewerId: string) {
    return {
        ...miniProfileSelect,
        followers: { where: { follower_id: viewerId }, select: { follower_id: true } },
        following: { where: { followee_id: viewerId }, select: { followee_id: true } },
    } satisfies Prisma.UserProfileSelect;
}

type RelatedProfileRow = Prisma.UserProfileGetPayload<{
    select: ReturnType<typeof relatedProfileSelect>;
}>;

function toRelatedProfile(p: RelatedProfileRow, viewerId: string) {
    const { followers, following, ...profile } = p;
    return {
        ...profile,
        is_me: profile.id === viewerId,
        followed_by_me: followers.length > 0,
        follows_me: following.length > 0,
    };
}

export async function updateProfile(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = updateProfileSchema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const {display_name, bio, username } = result.data;

    try {
        const profile = await prisma.userProfile.update({
            where: { id: userId },
            data: { 
                display_name,
                bio,
                user: username !== undefined ? { update: { username } } : undefined,
            },
            select: {
                display_name: true,
                avatar_key: true,
                bio: true,
                user: { select: { username: true } },
            }
        });

        return res.status(200).json({ success: true, profile })
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError) {
            if (err.code === "P2002") {
                return res.status(409).json({
                    success: false,
                    error: { formErrors: [], fieldErrors: { username: ["This username is already taken"] } },
                });
            }
            if (err.code === "P2025") {
                return res.status(404).json({ success: false, error: "Profile not found" });
            }
        }
        console.error("Update profile error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function viewProfile(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = profileIdSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { profile_id } = result.data;
    const targetId = profile_id === "me" ? userId : profile_id;

    try {
        const profile = await prisma.userProfile.findUnique({
            where: { id: targetId },
            select: profileSelect,
        });
    
        if (!profile) {
            return res.status(404).json({
                success: false,
                error: 'Profile not found!'
            })
        }

        return res.status(200).json({ success: true, profile })

    } catch(err) {
        console.error("Search profile error:", err);
        return res.status(500).json({ 
            success: false, 
            error: 'Error searching profile'
        });
    }
}

export async function followProfile(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = followParamsSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { profile_id } = result.data;

    if ( profile_id === userId ){
        return res.status(400).json({ success: false, error: "You can't follow yourself" });
    }

    try{
        const follow = await prisma.userFollowing.upsert({
            where: { follower_id_followee_id: { follower_id: userId, followee_id: profile_id } },
            create: { follower_id: userId, followee_id: profile_id },
            update: {},
        });

        return res.status(200).json({ success: true, follow })
    } catch (err) {
        console.error("Follow profile error:", err);
        return res.status(500).json({ 
            success: false, 
            error: 'Error following profile'
        });
    }
}

export async function unfollowProfile(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = followParamsSchema.safeParse(req.params);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            error: z.flattenError(result.error)
        });
    }

    const { profile_id } = result.data;

    try{
        const follow = await prisma.userFollowing.deleteMany({
            where: { follower_id: userId, followee_id: profile_id }
        });

        return res.status(204).send();
    } catch (err) {
        console.error("Unfollow profile error:", err);
        return res.status(500).json({ 
            success: false, 
            error: 'Error unfollowing profile'
        });
    }
}

type FollowDirection = "followers" | "following";

async function listFollows(req: Request, res: Response, direction: FollowDirection) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const params = profileIdSchema.safeParse(req.params);
    if (!params.success) {
        return res.status(400).json({ success: false, error: z.flattenError(params.error) });
    }
    const query = paginationQuerySchema.safeParse(req.query);
    if (!query.success) {
        return res.status(400).json({ success: false, error: z.flattenError(query.error) });
    }

    const { profile_id } = params.data;
    const targetId = profile_id === "me" ? userId : profile_id;
    const { limit, offset } = query.data;

    try {
        const exists = await prisma.userProfile.findUnique({
            where: { id: targetId },
            select: { id: true },
        });
        if (!exists) {
            return res.status(404).json({ success: false, error: "Profile not found" });
        }

        const relSelect = relatedProfileSelect(userId);

        if (direction === "followers") {
            const rows = await prisma.userFollowing.findMany({
                where: { followee_id: targetId },
                select: { created_at: true, follower: { select: relSelect } },
                orderBy: { created_at: "desc" },
                take: limit,
                skip: offset,
            });
            const users = rows.map((r) => ({ ...toRelatedProfile(r.follower, userId), followed_at: r.created_at }));
            return res.status(200).json({ success: true, users });
        }

        const rows = await prisma.userFollowing.findMany({
            where: { follower_id: targetId },
            select: { created_at: true, followee: { select: relSelect } },
            orderBy: { created_at: "desc" },
            take: limit,
            skip: offset,
        });
        const users = rows.map((r) => ({ ...toRelatedProfile(r.followee, userId), followed_at: r.created_at }));
        return res.status(200).json({ success: true, users });

    } catch (err) {
        console.error(`Get ${direction} error:`, err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export function getFollowers(req: Request, res: Response) {
    return listFollows(req, res, "followers");
}

export function getFollowing(req: Request, res: Response) {
    return listFollows(req, res, "following");
}

export async function searchProfiles(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const result = searchProfileSchema.safeParse(req.query);
    if (!result.success) {
        return res.status(400).json({ success: false, error: z.flattenError(result.error) });
    }

    const { q, limit, offset } = result.data;

    try {
        const profiles = await prisma.userProfile.findMany({
            where: {
                OR: [
                    { display_name: { contains: q, mode: "insensitive" } },
                    { user: { username: { contains: q, mode: "insensitive" } } },
                ],
            },
            select: miniProfileSelect,
            orderBy: { user: { username: "asc" } },
            take: limit,
            skip: offset,
        });

        return res.status(200).json({ success: true, profiles });
    } catch (err) {
        console.error("Search profiles error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function uploadAvatar(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    if (!req.file) {
        return res.status(400).json({ success: false, error: "No image provided or unsupported format" });
    }

    const current = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: { avatar_key: true },
    });
    if (!current) {
        return res.status(404).json({ success: false, error: "Profile not found" });
    }

    const avatar = await processAvatar(req.file.buffer).catch(() => null);
    if (!avatar) {
        return res.status(400).json({ success: false, error: "File is not a valid image" });
    }

    const key = `avatars/${userId}/${randomUUID()}.webp`;

    const avatarUrl = await storage.save(key, avatar, "image/webp").catch((err) => {
        console.error("Avatar storage error:", err);
        return null;
    });
    if (!avatarUrl) {
        return res.status(500).json({ success: false, error: "Could not save image" });
    }

    try {
        await prisma.userProfile.update({
            where: { id: userId },
            data: { avatar_key: key },
        });
    } catch (err) {
        await storage.remove(key).catch(() => {});
        console.error("Upload avatar error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }

    if (current.avatar_key) {
        await storage.remove(current.avatar_key).catch((err) => {
            console.error("Old avatar cleanup failed:", err);
        });
    }

    return res.status(200).json({ success: true, avatar_key: key });
}

export async function removeAvatar(req: Request, res: Response) {
    const userId = req.user?.id;
    if (!userId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const current = await prisma.userProfile.findUnique({
        where: { id: userId },
        select: { avatar_key: true },
    });
    if (!current) {
        return res.status(404).json({ success: false, error: "Profile not found" });
    }

    await prisma.userProfile.update({
        where: { id: userId },
        data: { avatar_key: null },
    });

    if (current.avatar_key) {
        await storage.remove(current.avatar_key).catch((err) => {
            console.error("Avatar cleanup failed:", err);
        });
    }

    return res.status(204).send();
}