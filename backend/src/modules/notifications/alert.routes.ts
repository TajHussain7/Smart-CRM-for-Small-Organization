import { Router } from "express";
import {
  listAlerts,
  unreadCount,
  markRead,
  markAllRead,
  retryAlertById,
  getSettings,
  updateSettings,
} from "./alert.controller";
import { authenticate } from "../../common/middleware/auth.middleware";
import { attachTenant } from "../../common/middleware/tenant.middleware";
import { validate } from "../../common/middleware/validate.middleware";
import { updateNotificationSettingsSchema } from "./notificationSettings.validation";

const router = Router();

router.use(authenticate, attachTenant);

router.get("/settings", getSettings);
router.patch("/settings", validate(updateNotificationSettingsSchema), updateSettings);

router.get("/", listAlerts);
router.get("/unread-count", unreadCount);
router.patch("/mark-all-read", markAllRead);
router.patch("/:id/read", markRead);
router.post("/:id/retry", retryAlertById);

export default router;

