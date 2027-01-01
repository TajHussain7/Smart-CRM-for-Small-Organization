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

test("Basic activates every module until the end of the calendar month", () => {
  const result = transition(rights(), { action: "ACTIVATE", plan: "BASIC", months: 1 }, now);
  expect(rights(result)).toMatchObject({ plan: "BASIC", school: true, gym: true, barber: true, revision: 1 });
  expect(result.expiresAt?.toISOString()).toBe("2027-01-31T18:59:59.999Z");
});

test.each(["STANDARD", "PREMIUM"])("Stored %s plans become Basic and keep their term", (plan) => {
  const expiresAt = new Date("2027-06-01T00:00:00Z");
  const old = { plan, status: "ACTIVE", expiresAt, revision: 3 } as unknown as Subscription;
  expect(rights(old)).toMatchObject({ plan: "BASIC", status: "ACTIVE", expiresAt, school: true, gym: true, barber: true });
  expect(transition(rights(old), { action: "RENEW", months: 1 }, now)).toMatchObject({
    plan: "BASIC", expiresAt: new Date("2027-06-30T18:59:59.999Z"),
  });
});

test("Renewal preserves remaining paid time and restarts expired plans from now", () => {
  const plan = transition(rights(), { action: "ACTIVATE", plan: "BASIC", months: 1 }, now);
  const renew = { action: "RENEW", months: 12 } as const;
  expect(transition(rights(plan), renew, now).expiresAt).toEqual(new Date("2028-01-31T18:59:59.999Z"));
  const later = new Date("2027-04-02T10:00:00Z");
  expect(transition(rights(plan, later), renew, later).expiresAt).toEqual(new Date("2028-03-31T18:59:59.999Z"));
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

const activate = (months: 1 | 12, at: string, from = rights()) =>
  transition(from, { action: "ACTIVATE", plan: "BASIC", months }, new Date(at));

test.each([
  ["2027-01-01T00:00:00+05:00", "2027-01-31T23:59:59.999+05:00"],
  ["2027-01-20T12:00:00+05:00", "2027-01-31T23:59:59.999+05:00"],
  ["2027-01-31T23:59:59+05:00", "2027-01-31T23:59:59.999+05:00"],
  ["2027-02-01T00:30:00+05:00", "2027-02-28T23:59:59.999+05:00"],
  ["2028-02-10T12:00:00+05:00", "2028-02-29T23:59:59.999+05:00"],
  ["2027-12-15T12:00:00+05:00", "2027-12-31T23:59:59.999+05:00"],
])("A month activated at %s ends at %s", (at, end) => {
  expect(activate(1, at).expiresAt).toEqual(new Date(end));
});

test("Twelve months count the first month", () => {
  expect(activate(12, "2027-01-01T09:00:00+05:00").expiresAt).toEqual(new Date("2027-12-31T23:59:59.999+05:00"));
});

test("Access closes at midnight and each renewal covers the next month", () => {
  const jan = activate(1, "2027-01-01T09:00:00+05:00");
  expect(rights(jan, new Date("2027-01-31T23:59:59+05:00")).status).toBe("ACTIVE");
  expect(rights(jan, new Date("2027-02-01T00:00:00+05:00"))).toMatchObject({ status: "EXPIRED", school: false });
  const renew = { action: "RENEW", months: 1 } as const;
  const early = new Date("2027-01-28T09:00:00+05:00");
  const feb = transition(rights(jan, early), renew, early);
  expect(feb.expiresAt).toEqual(new Date("2027-02-28T23:59:59.999+05:00"));
  expect(transition(rights(feb, early), renew, early).expiresAt).toEqual(new Date("2027-03-31T23:59:59.999+05:00"));
  const late = new Date("2027-04-09T09:00:00+05:00");
  expect(transition(rights(jan, late), renew, late).expiresAt).toEqual(new Date("2027-04-30T23:59:59.999+05:00"));
});

test("Paying during a trial never shortens it", () => {
  const start = new Date("2027-01-22T09:00:00+05:00");
  const running = rights(trial(start), start);
  expect(activate(1, "2027-01-25T09:00:00+05:00", running).expiresAt).toEqual(new Date("2027-02-28T23:59:59.999+05:00"));
});
