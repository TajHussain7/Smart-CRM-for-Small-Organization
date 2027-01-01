import { checkIn, deviceAnalytics } from "./deviceAnalytics";
import rateLimit from "express-rate-limit";
import { workspaceAccess } from "./access";
import { Router, Request, RequestHandler } from "express";
import { z } from "zod";
import { authenticate } from "../../common/middleware/auth.middleware";
import { BadRequestError, ForbiddenError, NotFoundError, ConflictError } from "../../common/errors";
import { sendSuccess } from "../../common/utils/apiResponse";
import { Workspace } from "../workspaces/workspace.model";
import { Admin } from "../auth/admin.model";
import { cancelPendingNotifications } from "../notifications/notificationQueue.service";
import { access, activateUntil, renewUntil, transition, Subscription } from "./policy";
import { basicPrice, setBasicPrice } from "./planPrice.model";

const router = Router();
const months = z.union([z.literal(1), z.literal(12)]);
const revision = z.number().int().nonnegative();
const price = z.object({ monthlyPrice: z.number().int().min(1).max(10_000_000) }).strict();
const changes = z.union([
  z.object({ action: z.literal("ACTIVATE"), plan: z.literal("BASIC"), months, revision }).strict(),
  z.object({ action: z.literal("RENEW"), months, revision }).strict(),
  z.object({ action: z.enum(["RESUME", "EXPIRE", "SUSPEND"]), revision }).strict(),
]);

// What a Super Admin may see of a workspace: its plan only, never its modules or records.
function planOf(workspace: Parameters<typeof access>[0]) {
  const now = new Date();
  const current = access(workspace, now);
  const { plan, status, expiresAt, revision } = current;
  return {
    plan, status, expiresAt, revision,
    // Expiry each choice would give, so the apps never calculate it themselves.
    terms: ([1, 12] as const).map(months => ({
      months,
      activateUntil: activateUntil(current, months, now),
      renewUntil: renewUntil(current, months, now),
    })),
  };
}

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

// Anonymous write-only reports include installations that haven't signed in.
router.post("/devices/check-in", rateLimit({
  windowMs: 60000, max: 120, standardHeaders: true, legacyHeaders: false,
}), checkIn);

router.use(authenticate);
router.get("/me", async (req, res, next) => {
  try {
    const [rights, superAdmin, monthlyPrice] = await Promise.all([
      workspaceAccess(req.user!.workspaceId), isSuper(req), basicPrice(),
    ]);
    sendSuccess(res, 200, "Subscription", { ...rights, superAdmin, monthlyPrice });
  } catch (error) { next(error); }
});

router.use(async (req, res, next) => {
  try {
    if (!await isSuper(req)) throw new ForbiddenError("Super Admin access required.");
    next();
  } catch (error) { next(error); }
});

router.get("/devices", deviceAnalytics);

router.get("/", async (req, res, next) => {
  try {
    const rows = await Workspace.find({ isDemo: { $ne: true } }).sort({ createdAt: -1 }).lean();
    const admins = await Admin.find({ workspaceId: { $in: rows.map(w => w._id) } })
      .select("workspaceId name email").sort({ _id: -1 }).lean();
    // Sorted newest first, so the account that created the workspace is the one kept.
    const owners = new Map(admins.map(a => [String(a.workspaceId), a]));
    sendSuccess(res, 200, "Workspace owners", rows.map(w => {
      const owner = owners.get(String(w._id));
      return {
        _id: w._id, name: w.name, createdAt: w.createdAt, own: String(w._id) === req.user!.workspaceId,
        ownerName: owner?.name || w.ownerName, ownerEmail: owner?.email || w.ownerEmail,
        ...planOf(w),
      };
    }));
  } catch (error) { next(error); }
});

router.put("/price", async (req, res, next) => {
  try {
    const body = price.safeParse(req.body);
    if (!body.success) throw new BadRequestError("Enter a monthly price in whole rupees, from 1 to 10,000,000.");
    const monthlyPrice = await setBasicPrice(body.data.monthlyPrice, req.user!.userId);
    sendSuccess(res, 200, "Basic plan price updated", { monthlyPrice });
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
    if (subscription.expiresAt?.getTime() !== current.expiresAt?.getTime()) {
      // The plan is already saved, so a failure here must not report the change as failed.
      await cancelPendingNotifications(workspace._id, "subscription", workspace._id, "Cancelled: the plan changed")
        .catch(error => console.error("[Subscriptions] Could not cancel reminders:", error instanceof Error ? error.message : error));
    }
    sendSuccess(res, 200, "Subscription updated", planOf(updated));
  } catch (error) { next(error); }
});

export default router;
