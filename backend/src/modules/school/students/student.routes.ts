import { Router } from "express";
import {
  create,
  list,
  search,
  getOne,
  update,
  remove,
} from "./student.controller";
import { authenticate } from "../../../common/middleware/auth.middleware";
import { attachTenant } from "../../../common/middleware/tenant.middleware";
import { validate } from "../../../common/middleware/validate.middleware";
import {
  createStudentSchema,
  updateStudentSchema,
} from "./student.validation";

const router = Router();

router.use(authenticate, attachTenant);

router.post("/", validate(createStudentSchema), create);
router.get("/search", search);
router.get("/", list);
router.get("/:id", getOne);
router.patch("/:id", validate(updateStudentSchema), update);
router.delete("/:id", remove);

export default router;
