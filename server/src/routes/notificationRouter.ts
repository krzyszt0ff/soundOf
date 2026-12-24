import express from "express";
import {
    clearNotifications,
    deleteNotification,
    listNotifications,
    markNotificationsRead,
    unreadCount,
} from "../controllers/notificationController.js";

const router = express.Router();

// my notifications, newest first
// INPUT (query): limit (optional), cursor (optional)
// OUTPUT: success: true, notifications, next_cursor OR success: false, error
router.get("/", listNotifications);

// number of unread notifications (for the dot on the bell)
// OUTPUT: success: true, count OR success: false, error
router.get("/unread-count", unreadCount);

// marking notifications as read
// INPUT (body): ids (optional, without them all are marked)
// OUTPUT: success: true, count OR success: false, error
router.post("/read", markNotificationsRead);

// deleting all my notifications
// OUTPUT: 204 No Content OR success: false, error
router.delete("/", clearNotifications);

// deleting one notification
// INPUT (params): id
// OUTPUT: 204 No Content OR success: false, error
router.delete("/:id", deleteNotification);

export default router;