import { access, transition, trial, type Subscription } from "../../src/modules/subscriptions/policy";

const now = new Date("2027-01-31T10:00:00Z");
const workspace = { schoolEnabled: true, gymEnabled: false, barberEnabled: false };
const rights = (subscription?: Subscription, at = now) => access({ ...workspace, subscription }, at);

test("Existing workspaces retain their module flags", () => {
  expect(rights()).toMatchObject({ plan: "LEGACY", school: true, gym: false, barber: false });
});

test("Trial lasts exactly 14 days and includes all modules", () => {
  const sub = trial(now);
  expect(rights(sub)).toMatchObject({ school: true, gym: true, barber: true });
  expect(rights(sub, new Date("2027-02-14T09:59:59Z")).status).toBe("ACTIVE");
  expect(rights(sub, new Date("2027-02-14T10:00:00Z"))).toMatchObject({
    status: "EXPIRED", school: false, gym: false, barber: false,
  });
});

test("Basic activates every module and respects month end", () => {
  const result = transition(rights(), { action: "ACTIVATE", plan: "BASIC", months: 1 }, now);
  expect(rights(result)).toMatchObject({ plan: "BASIC", school: true, gym: true, barber: true, revision: 1 });
  expect(result.expiresAt?.toISOString()).toBe("2027-02-28T10:00:00.000Z");
});

test.each(["STANDARD", "PREMIUM"])("Stored %s plans become Basic and keep their term", (plan) => {
  const expiresAt = new Date("2027-06-01T00:00:00Z");
  const old = { plan, status: "ACTIVE", expiresAt, revision: 3 } as unknown as Subscription;
  expect(rights(old)).toMatchObject({ plan: "BASIC", status: "ACTIVE", expiresAt, school: true, gym: true, barber: true });
  expect(transition(rights(old), { action: "RENEW", months: 1 }, now)).toMatchObject({
    plan: "BASIC", expiresAt: new Date("2027-07-01T00:00:00Z"),
  });
});

test("Renewal preserves remaining paid time and restarts expired plans from now", () => {
  const plan = transition(rights(), { action: "ACTIVATE", plan: "BASIC", months: 1 }, now);
  const renew = { action: "RENEW", months: 12 } as const;
  expect(transition(rights(plan), renew, now).expiresAt).toEqual(new Date("2028-02-28T10:00:00Z"));
  const later = new Date("2027-04-02T10:00:00Z");
  expect(transition(rights(plan, later), renew, later).expiresAt).toEqual(new Date("2028-04-02T10:00:00Z"));
  expect(() => transition(rights(trial(now)), renew, now)).toThrow();
});

test("Suspension preserves the term and expired access cannot be resumed", () => {
  const sub = trial(now);
  const paused = transition(rights(sub), { action: "SUSPEND" }, now);
  expect(rights(paused)).toMatchObject({ school: false, gym: false, barber: false });
  const resumed = transition(rights(paused), { action: "RESUME" }, now);
  expect(resumed.expiresAt).toEqual(sub.expiresAt);
  const ended = transition(rights(resumed), { action: "EXPIRE" }, now);
  expect(rights(ended).status).toBe("EXPIRED");
  expect(() => transition(rights(ended), { action: "RESUME" }, now)).toThrow();
});
