import sharp from "sharp";

const AVATAR_SIZE = 256;

export async function processAvatar(input: Buffer): Promise<Buffer> {
    return sharp(input)
        .rotate()
        .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover" })
        .webp({ quality: 80 })
        .toBuffer();
}