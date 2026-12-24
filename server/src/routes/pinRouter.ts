import express from "express";
import { requireAuth } from "../middleware/requireAuth.js";
import { commentPin, createPin, deleteComment, deletePin, getNearbyPins, getPinsInBounds, likePin, unlikePin, viewPinComments, getPin, reportPin } from "../controllers/pinController.js";

const router = express.Router();

// creating a new pin (logged-in users only)
// INPUT: deezer_track_id, lat, lon, description (optional)
// OUTPUT: success: true, pin OR success: false, error
router.post("/", requireAuth, createPin);

// loading pins around a point (user's location)
// INPUT (query): lat, lon, radius (optional, meters), limit (optional)
// OUTPUT: success: true, pins (sorted by distance) OR success: false, error 
router.get("/nearby", requireAuth, getNearbyPins);

// liking a pin (logged-in users only)
// INPUT (params): id
// OUTPUT: success: true, pinLike OR success: false, error
router.post("/:id/like", requireAuth, likePin);

// unliking a pin (logged-in users only)
// INPUT (params): id
// OUTPUT: 204 No Content OR success: false, error
router.delete("/:id/like", requireAuth, unlikePin);

// commenting a pin (logged-in users only)
// INPUT: (params) id, (body) comment
// OUTPUT: success: true, comment OR success: false, error
router.post("/:id/comment", requireAuth, commentPin);

// viewing pin's comments (logged-in users only)
// INPUT: (params) id
// OUTPUT: success: true, comments OR success: false, error
router.get("/:id/comment", requireAuth, viewPinComments);

// deleting a pin comment (logged-in users only)
// INPUT (params): (Pin) id, commentId
// OUTPUT: 204 No Content OR success: false, error
router.delete("/:id/comment/:commentId", requireAuth, deleteComment);

// deleting a pin (logged-in users only)
// INPUT (params): (Pin) id
// OUTPUT: 204 No Content OR success: false, error
router.delete("/:id", requireAuth, deletePin);

// loading pins inside a map rectangle (visible map area)
// INPUT (query): minLat, minLon, maxLat, maxLon, limit (optional)
// OUTPUT: success: true, pins (newest first) OR success: false, error
router.get("/in-bounds", requireAuth, getPinsInBounds);

// szczegóły jednego pina (z uwzględnieniem widoczności)
// INPUT (params): id
// OUTPUT: success: true, pin (+ liked_by_me) OR success: false, error
router.get("/:id", requireAuth, getPin);

// reporting a pin (logged-in users only); also hides it from the reporter's feed
// INPUT: (params) id, (body) reason, details (optional)
// OUTPUT: success: true OR success: false, error
router.post("/:id/report", requireAuth, reportPin);

export default router;
