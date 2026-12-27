import { Router } from "express";
import { create, list, getOne, updateStatus } from "./booking.controller";
import { authenticate } from "../../../../common/middleware/auth.middleware";
import { attachTenant } from "../../../../common/middleware/tenant.middleware";
import { validate } from "../../../../common/middleware/validate.middleware";
import {
  createBarberAppointmentSchema,
  updateBarberAppointmentStatusSchema,
} from "./booking.validation";

const router = Router();

router.use(authenticate, attachTenant);

router.post("/", validate(createBarberAppointmentSchema), create);
router.get("/", list);
router.get("/:id", getOne);
router.patch("/:id/status", validate(updateBarberAppointmentStatusSchema), updateStatus);

export default router;
