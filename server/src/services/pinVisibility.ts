import { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../lib/prisma.js";

export function visiblePinsSql(viewerId: string): Prisma.Sql {
    return Prisma.sql`(
        p.visibility = 'public'
        OR p.user_id = ${viewerId}
        OR (
            p.visibility = 'friends'
            AND EXISTS (
                SELECT 1 FROM "UserFollowing" f
                WHERE f.follower_id = ${viewerId} AND f.followee_id = p.user_id
            )
            AND EXISTS (
                SELECT 1 FROM "UserFollowing" f
                WHERE f.follower_id = p.user_id AND f.followee_id = ${viewerId}
            )
        )
    )`;
}

export function visiblePinsWhere(viewerId: string): Prisma.PinWhereInput {
    return {
        OR: [
            { visibility: "public" },
            { user_id: viewerId },
            {
                visibility: "friends",
                user: {
                    followers: { some: { follower_id: viewerId } }, // I follow the author AND
                    following: { some: { followee_id: viewerId } }, // the author follows me
                },
            },
        ],
    };
}

export async function canViewPin(pinId: string, viewerId: string): Promise<boolean> {
    const pin = await prisma.pin.findFirst({
        where: { AND: [{ id: pinId }, visiblePinsWhere(viewerId)] },
        select: { id: true },
    });
    return pin !== null;
}