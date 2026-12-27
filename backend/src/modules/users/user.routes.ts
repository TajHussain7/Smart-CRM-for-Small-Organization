import { Router, Request, Response, NextFunction } from "express";
import { Admin } from "../auth/admin.model";
import { authenticate } from "../../common/middleware/auth.middleware";
import { attachTenant } from "../../common/middleware/tenant.middleware";
import { sendSuccess } from "../../common/utils/apiResponse";

const router = Router();

router.use(authenticate, attachTenant);

router.get("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const admins = await Admin.find({ workspaceId: req.user!.workspaceId })
      .select("_id name email")
      .sort({ name: 1 })
      .lean();
    const staff = admins.map((admin) => ({
      _id: admin._id,
      id: admin._id,
      name: admin.name,
      email: admin.email,
      role: "ADMIN",
    }));
    return sendSuccess(res, 200, "Staff fetched successfully", staff);
  } catch (error) {
    next(error);
  }
});

export default router;
