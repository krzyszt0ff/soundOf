export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function validateImage(file: File): string | null {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) return "Only JPG, PNG or WebP images are allowed";
    if (file.size > MAX_IMAGE_BYTES) return "Image can't be larger than 5 MB";
    return null;
}