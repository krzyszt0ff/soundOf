import { Request, Response } from "express";
import { followParamsSchema, profileIdSchema, updateProfileSchema, paginationQuerySchema, searchProfileSchema } from "../schemas/profileSchemas.js";
import { prisma } from "../lib/prisma.js";
import { Prisma } from "../generated/prisma/client.js";
import { randomUUID } from "node:crypto";
import { processAvatar } from "../services/imageService.js";
import { storage } from "../services/storage/index.js";
import { visiblePinsWhere } from "../services/pinVisibility.js";
import { usernameParamsSchema } from "../schemas/profileSchemas.js";
import { notifyFollow, retractFollow } from "../services/notifications.js";
import { totalXp } from "../services/xp.js";
import { levelInfo } from "../services/levels.js";
import * as z from 'zod';

const profileSelect = (viewerId: string) => ({
    avatar_key: true,
    display_name: true,
    user: { select: { username: true } },
    bio: true,
    _count: { select: { followers: true, following: true, pins: { where: visiblePinsWhere(viewerId) } } },
}) satisfies Prisma.UserProfileSelect;

const miniProfileSelect = {
    id: true,
    display_name: true,
    avatar_key: true,
    user: { select: { username: true } },
} satisfies Prisma.UserProfileSelect;

function relationSelect(viewerId: string) {
    return {
        followers: { where: { follower_id: viewerId }, select: { follower_id: true } },
        following: { where: { followee_id: viewerId }, select: { followee_id: true } },
    } satisfies Prisma.UserProfileSelect;
}

function relatedProfileSelect(viewerId: string) {
    return { ...miniProfileSelect, ...relationSelect(viewerId) } satisfies Prisma.UserProfileSelect;
}

function withRelation<T extends { id: string; followers: unknown[]; following: unknown[] }>(
    row: T,
    viewerId: string,
) {
    const { followers, following, ...profile } = row;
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
        const [profile, xp] = await Promise.all([
            prisma.userProfile.findUnique({ where: { id: targetId }, select: profileSelect(userId) }),
            totalXp(targetId),
        ]);

        if (!profile) {
            return res.status(404).json({
                success: false,
                error: 'Profile not found!'
            })
        }

        return res.status(200).json({ success: true, profile: { ...profile, level: levelInfo(xp) } });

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

        await notifyFollow(userId, profile_id);

        return res.status(200).json({ success: true, follow })
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
        return res.status(404).json({ success: false, error: "Profile not found" });
}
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

        await retractFollow(userId, profile_id);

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
            const users = rows.map((r) => ({ ...withRelation(r.follower, userId), followed_at: r.created_at }));
            return res.status(200).json({ success: true, users });
        }

        const rows = await prisma.userFollowing.findMany({
            where: { follower_id: targetId },
            select: { created_at: true, followee: { select: relSelect } },
            orderBy: { created_at: "desc" },
            take: limit,
            skip: offset,
        });
        const users = rows.map((r) => ({ ...withRelation(r.followee, userId), followed_at: r.created_at }));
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

type NameMatch = { startsWith: string } | { contains: string };

// matches the username or the display name, ignoring letter case
function nameMatches(match: NameMatch): Prisma.UserProfileWhereInput {
    const filter = { ...match, mode: "insensitive" as const };
    return { OR: [{ user: { username: filter } }, { display_name: filter }] };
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

    const { q, limit } = result.data;
    const pattern = q.replace(/[\\%_]/g, "\\$&");
    const select = relatedProfileSelect(userId);

    try {
        // names that start with the query are the better matches, so they go first
        const starting = await prisma.userProfile.findMany({
            where: { AND: [{ id: { not: userId } }, nameMatches({ startsWith: pattern })] },
            select,
            orderBy: { user: { username: "asc" } },
            take: limit,
        });

        // the rest of the list: names that only contain the query somewhere inside
        const containing =
            starting.length < limit
                ? await prisma.userProfile.findMany({
                      where: {
                          AND: [
                              { id: { notIn: [userId, ...starting.map((p) => p.id)] } },
                              nameMatches({ contains: pattern }),
                          ],
                      },
                      select,
                      orderBy: { user: { username: "asc" } },
                      take: limit - starting.length,
                  })
                : [];

        // an exact username beats everything else
        const exact = q.toLowerCase();
        const isExact = (row: { user: { username: string } }) => row.user.username.toLowerCase() === exact;
        const rows = [...starting, ...containing].sort((a, b) => Number(isExact(b)) - Number(isExact(a)));

        const profiles = rows.map((row) => withRelation(row, userId));
        return res.status(200).json({ success: true, profiles });
    } catch (err) {
        console.error("Search profiles error:", err);
        return res.status(500).json({ success: false, error: "Database error occurred" });
    }
}

export async function viewProfileByUsername(req: Request, res: Response) {
    const viewerId = req.user?.id;
    if (!viewerId) {
        return res.status(401).json({ success: false, error: "Unauthorized!" });
    }

    const params = usernameParamsSchema.safeParse(req.params);
    if (!params.success) {
        return res.status(400).json({ success: false, error: z.flattenError(params.error) });
    }

    try {
        const account = await prisma.userCredentials.findUnique({
            where: { username: params.data.username },
            select: {
                username: true,
                profile: {
                    select: {
                        id: true,
                        display_name: true,
                        avatar_key: true,
                        bio: true,
                        _count: {
                            select: {
                                followers: true,
                                following: true,
                                pins: { where: visiblePinsWhere(viewerId) },
                            },
                        },
                        ...relationSelect(viewerId),
                    },
                },
            },
        });

        if (!account?.profile) {
            return res.status(404).json({ success: false, error: "Profile not found" });
        }

        const xp = await totalXp(account.profile.id);

        return res.status(200).json({
            success: true,
            profile: {
                ...withRelation(account.profile, viewerId),
                username: account.username,
                level: levelInfo(xp),
            },
        });
    } catch (err) {
        console.error("View profile by username error:", err);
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