import type { ErrorRequestHandler } from "express";
import multer from "multer";

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({ success: false, error: err.message });
  }
  
  if (err?.expose && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ success: false, error: "Invalid request" });
  }

  console.error("Unhandled error:", err);
  return res.status(500).json({ success: false, error: "Internal server error" });
};