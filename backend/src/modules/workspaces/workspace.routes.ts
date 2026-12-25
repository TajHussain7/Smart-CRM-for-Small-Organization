import { Router } from "express";
import { getMine } from "./workspace.controller";
import { authenticate } from "../../common/middleware/auth.middleware";

const router = Router();

router.get("/me", authenticate, getMine);

export default router;
