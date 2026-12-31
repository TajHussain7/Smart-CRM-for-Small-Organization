import { workspaceAccess } from "./access";
import { Router, Request, RequestHandler } from "express";
import { z } from "zod";
import { authenticate } from "../../common/middleware/auth.middleware";
import { BadRequestError, ForbiddenError, NotFoundError, ConflictError } from "../../common/errors";
import { sendSuccess } from "../../common/utils/apiResponse";
import { Workspace } from "../workspaces/workspace.model";
import { Admin } from "../auth/admin.model";
import { access, plans, transition, Subscription } from "./policy";
import attendance from "./teacherAttendance";

const router = Router();
const months = z.union([z.literal(1), z.literal(12)]);
const revision = z.number().int().nonnegative();
const changes = z.union([
  z.object({ action: z.literal("ACTIVATE"), plan: z.enum(plans), months, revision }).strict(),
  z.object({ action: z.literal("RENEW"), months, revision }).strict(),
  z.object({ action: z.enum(["RESUME", "EXPIRE", "SUSPEND"]), revision }).strict(),
]);

async function isSuper(req: Request) {
  const { userId, workspaceId } = req.user!;
  const ids = (process.env.SUPER_ADMIN_IDS || "").split(",").map(id => id.trim()).filter(Boolean);
  if (!ids.includes(userId)) return false;
  const [admin, workspace] = await Promise.all([
    Admin.exists({ _id: userId, workspaceId, isEmailVerified: true }),
    Workspace.exists({ _id: workspaceId, isDemo: { $ne: true }, name: { $not: /demo/i } }),
  ]);
  return !!admin && !!workspace;
}

export const requirePlan: RequestHandler = async (req, res, next) => {
  try {
    const rights = await workspaceAccess(req.user!.workspaceId);
    if (req.body && Object.hasOwn(req.body, "workspaceId")) {
      if (req.body.workspaceId !== req.user!.workspaceId) throw new ForbiddenError("Workspace mismatch.");
      delete req.body.workspaceId;
    }
    const path = req.path.toLowerCase();
    const gym = /^\/(school\/)?gym(\/|$)/.test(path) ||
      req.body?.module === "gym" || !!req.body?.gymMembership?.enabled || req.query.gymMembersOnly === "true" || req.query.excludeGymMembers === "true";
    const barber = req.body?.module === "barber" || /^\/(school\/)?barber(\/|$)/.test(path);
    if (rights.status !== "ACTIVE") throw new ForbiddenError("Subscription " + rights.status.toLowerCase() + ". Contact your administrator.");
    if ((gym && !rights.gym) || (barber && !rights.barber) || (!gym && !barber && path.startsWith("/school") && !rights.school)) {
      throw new ForbiddenError("This module is unavailable on your current plan.");
    }
    res.locals.rights = rights;
    next();
  } catch (error) { next(error); }
};

router.use(authenticate);
router.get("/me", async (req, res, next) => {
  try {
    const rights = await workspaceAccess(req.user!.workspaceId);
    sendSuccess(res, 200, "Subscription", { ...rights, superAdmin: await isSuper(req) });
  } catch (error) { next(error); }
});

router.use(async (req, res, next) => {
  try {
    if (!await isSuper(req)) throw new ForbiddenError("Super Admin access required.");
    next();
  } catch (error) { next(error); }
});

router.get("/", async (_req, res, next) => {
  try {
    const rows = await Workspace.find({ isDemo: { $ne: true } }).sort({ name: 1 }).lean();
    sendSuccess(res, 200, "Workspaces", rows.map(w => ({ _id: w._id, name: w.name, ...access(w) })));
  } catch (error) { next(error); }
});

router.param("workspaceId", async (_req, res, next, id) => {
  try {
    if (!/^[a-f\d]{24}$/i.test(id)) throw new BadRequestError("Invalid workspace ID.");
    const workspace = await Workspace.findOne({ _id: id, isDemo: { $ne: true } }).lean();
    if (!workspace) throw new NotFoundError("Workspace not found.");
    res.locals.workspace = workspace;
    next();
  } catch (error) { next(error); }
});

router.patch("/:workspaceId", async (req, res, next) => {
  try {
    const parsed = changes.safeParse(req.body);
    if (!parsed.success) throw new BadRequestError("Invalid subscription action, term or plan.");
    const workspace = res.locals.workspace;
    const now = new Date();
    const current = access(workspace, now);
    const stale = new ConflictError("Subscription changed. Refresh and try again.");
    if (current.revision !== parsed.data.revision) throw stale;
    let subscription: Subscription;
    try { subscription = transition(current, parsed.data, now); }
    catch { throw new BadRequestError("Invalid action for this subscription."); }
    subscription.changedBy = req.user!.userId;
    const flags = access({ ...workspace, subscription }, now);
    const updated = await Workspace.findOneAndUpdate({
      _id: workspace._id,
      ...(workspace.subscription ? { "subscription.revision": current.revision } : { subscription: null }),
    }, { $set: {
      subscription,
      ...(subscription.plan === "LEGACY" ? {} : {
        schoolEnabled: flags.school, gymEnabled: flags.gym, barberEnabled: flags.barber,
      }),
    } }, { returnDocument: "after", runValidators: true }).lean();
    if (!updated) throw stale;
    sendSuccess(res, 200, "Subscription updated", access(updated));
  } catch (error) { next(error); }
});

router.use("/:workspaceId/teacher-attendance", attendance);
export default router;
