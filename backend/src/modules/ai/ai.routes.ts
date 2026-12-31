import { Router } from "express";
import { assistant, followUp, operationalSummary } from "./ai.controller";
import { authenticate } from "../../common/middleware/auth.middleware";
import { attachTenant } from "../../common/middleware/tenant.middleware";
import { validate } from "../../common/middleware/validate.middleware";
import { aiRateLimiter } from "../../common/middleware/rateLimit.middleware";
import { assistantSchema, followUpSchema, summarySchema } from "./ai.validation";

const router = Router();

router.use(authenticate, attachTenant, aiRateLimiter);

router.post("/assistant", validate(assistantSchema), assistant);
router.post("/follow-up", validate(followUpSchema), followUp);
router.post("/summary", validate(summarySchema), operationalSummary);

export default router;

