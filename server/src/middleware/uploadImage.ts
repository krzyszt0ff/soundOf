import multer from "multer";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

export const uploadImage = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_SIZE_BYTES, files: 1 },
    fileFilter: (_req, file, cb) => cb(null, ALLOWED_TYPES.includes(file.mimetype)),
});