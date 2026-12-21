import express from "express";
import { dismissPin, getFeed, markPinsSeen } from "../controllers/feedController.js";

const router = express.Router();

// feed of pins sorted by distance, skipping recently seen ones
// INPUT (query): lat, lon, include_seen (optional), limit (optional) OR cursor, limit (optional)
// OUTPUT: success: true, pins, next_cursor (null at the end) OR success: false, error
router.get("/", getFeed);

// marking pins as seen
// INPUT (body): pin_ids
// OUTPUT: 204 No Content OR success: false, error
router.post("/seen", express.text(), markPinsSeen);

// hiding a pin from the feed for good ("not interested")
// INPUT (body): pin_id
// OUTPUT: 204 No Content OR success: false, error
router.post("/dismiss", dismissPin);

export default router;