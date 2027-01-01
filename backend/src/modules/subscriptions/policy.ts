export type PaidPlan = "BASIC";
export const TRIAL_DAYS = 14;
export type Subscription = {
  plan: PaidPlan | "TRIAL" | "LEGACY";
  status: "ACTIVE" | "SUSPENDED" | "EXPIRED";
  expiresAt: Date | null;
  changedBy?: string;
  revision: number;
};
export type Change =
  | { action: "ACTIVATE"; plan: PaidPlan; months: 1 | 12 }
  | { action: "RENEW"; months: 1 | 12 }
  | { action: "SUSPEND" | "EXPIRE" | "RESUME" };

export function trial(now = new Date()): Subscription {
  return { plan: "TRIAL", status: "ACTIVE", expiresAt: new Date(now.getTime() + TRIAL_DAYS * 86400000), revision: 0 };
}

export function access(workspace: {
  subscription?: Subscription | null;
  schoolEnabled: boolean;
  gymEnabled: boolean;
  barberEnabled: boolean;
}, now = new Date()) {
  const current: Subscription = workspace.subscription ?? {
    plan: "LEGACY", status: "ACTIVE", expiresAt: null, revision: 0,
  };
  const { expiresAt, revision } = current;
  // Records may still hold the retired STANDARD and PREMIUM plans; they are Basic now.
  const plan: Subscription["plan"] = current.plan === "TRIAL" || current.plan === "LEGACY" ? current.plan : "BASIC";
  const expired = expiresAt ? expiresAt <= now : plan !== "LEGACY";
  const status = expired ? "EXPIRED" : current.status;
  const active = status === "ACTIVE";
  const legacy = plan === "LEGACY";
  return {
    plan, expiresAt, revision, status,
    school: active && (!legacy || workspace.schoolEnabled !== false),
    gym: active && (!legacy || workspace.gymEnabled !== false),
    barber: active && (!legacy || workspace.barberEnabled !== false),
  };
}

function addMonths(base: Date, months: number) {
  const end = new Date(base);
  end.setUTCMonth(base.getUTCMonth() + months + 1, 0);
  end.setUTCDate(Math.min(base.getUTCDate(), end.getUTCDate()));
  return end;
}

export function transition(current: ReturnType<typeof access>, change: Change, now: Date): Subscription {
  const next: Subscription = {
    plan: current.plan, status: "ACTIVE", expiresAt: current.expiresAt, revision: current.revision + 1,
  };
  switch (change.action) {
    case "ACTIVATE":
      return { ...next, plan: change.plan, expiresAt: addMonths(now, change.months) };
    case "RENEW":
      if (current.plan === "LEGACY" || current.plan === "TRIAL" || current.status === "SUSPENDED") break;
      return { ...next, expiresAt: addMonths(current.expiresAt && current.expiresAt > now ? current.expiresAt : now, change.months) };
    case "SUSPEND":
      if (current.status === "ACTIVE") return { ...next, status: "SUSPENDED" };
      break;
    case "RESUME":
      if (current.status === "SUSPENDED") return next;
      break;
    case "EXPIRE":
      if (current.status !== "EXPIRED") return { ...next, status: "EXPIRED", expiresAt: now };
  }
  throw new Error("This action is unavailable for the current subscription.");
}
