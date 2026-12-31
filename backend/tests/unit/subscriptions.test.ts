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

test.each([
  ["BASIC", false, false],
  ["STANDARD", true, false],
  ["PREMIUM", true, true],
] as const)("Plan %s activates the correct modules and respects month end", (plan, gym, barber) => {
  const result = transition(rights(), { action: "ACTIVATE", plan, months: 1 }, now);
  expect(rights(result)).toMatchObject({ school: true, gym, barber, revision: 1 });
  expect(result.expiresAt?.toISOString()).toBe("2027-02-28T10:00:00.000Z");
});

test("Renewal preserves remaining paid time and restarts expired plans from now", () => {
  const plan = transition(rights(), { action: "ACTIVATE", plan: "STANDARD", months: 1 }, now);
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
