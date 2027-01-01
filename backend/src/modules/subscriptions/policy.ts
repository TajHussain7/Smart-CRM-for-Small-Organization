import { getDateStringInTimezone, parseLocalDateTimeToUtc } from "../../common/utils/timezone";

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

/**
 * Paid terms follow the calendar: the month containing start is the first one
 * covered, and access ends with the last moment of the last month (local time).
 */
function endOfTerm(start: Date, months: number) {
  const [year, month] = getDateStringInTimezone(start).split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1 + months, 1)).toISOString().slice(0, 10);
  return new Date(parseLocalDateTimeToUtc(next, "00:00")!.getTime() - 1);
}

type Current = Pick<Subscription, "plan" | "expiresAt">;

// A running trial is never cut short: the paid month is the one in which it ends.
export function activateUntil({ plan, expiresAt }: Current, months: number, now: Date) {
  return endOfTerm(plan === "TRIAL" && expiresAt && expiresAt > now ? expiresAt : now, months);
}

// Renewal continues from the current expiry, or covers this month if that has passed.
export function renewUntil({ expiresAt }: Current, months: number, now: Date) {
  return endOfTerm(expiresAt && expiresAt > now ? new Date(expiresAt.getTime() + 1) : now, months);
}

export function transition(current: ReturnType<typeof access>, change: Change, now: Date): Subscription {
  const next: Subscription = {
    plan: current.plan, status: "ACTIVE", expiresAt: current.expiresAt, revision: current.revision + 1,
  };
  switch (change.action) {
    case "ACTIVATE":
      return { ...next, plan: change.plan, expiresAt: activateUntil(current, change.months, now) };
    case "RENEW":
      if (current.plan === "LEGACY" || current.plan === "TRIAL" || current.status === "SUSPENDED") break;
      return { ...next, expiresAt: renewUntil(current, change.months, now) };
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
