import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  respondToCircleInvite,
} from "../controllers/notification.controller.js";

const router = Router();
router.use(verifyJWT);

router.get("/", getMyNotifications);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);
router.post("/:notificationId/respond", respondToCircleInvite);
router.delete("/:notificationId", deleteNotification);

export default router;
