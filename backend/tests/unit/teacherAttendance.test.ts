import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import router, { requirePlan } from "../../src/modules/subscriptions/routes";
import register from "../../src/modules/school/teachers/teacherAttendance.routes";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Teacher } from "../../src/modules/school/teachers/teacher.model";
import { Admin } from "../../src/modules/auth/admin.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import "../../src/modules/subscriptions/planPrice.model";

jest.mock("../../src/common/middleware/auth.middleware", () => ({
  authenticate: (_req: Request, _res: Response, next: NextFunction) => next(),
}));

const school = "1".repeat(24);
const teacherId = "2".repeat(24);
const userId = "3".repeat(24);
const entry = "4".repeat(24);
const date = "2027-01-01";
const mark = { teacherId, status: "PRESENT" };
const day = { date, records: [mark] };
const attendance = mongoose.model("TeacherAttendance");
const previous = process.env.SUPER_ADMIN_IDS;
const workspace = { _id: school, schoolEnabled: true, gymEnabled: false, barberEnabled: false };

beforeEach(() => {
  process.env.SUPER_ADMIN_IDS = userId;
  jest.spyOn(Admin, "exists").mockResolvedValue({ _id: userId } as never);
  jest.spyOn(Workspace, "exists").mockResolvedValue({ _id: school } as never);
  jest.spyOn(Workspace, "findOne").mockReturnValue({ lean: async () => workspace } as never);
  jest.spyOn(Workspace, "findById").mockReturnValue({ lean: async () => workspace } as never);
});

afterEach(() => {
  if (previous === undefined) delete process.env.SUPER_ADMIN_IDS;
  else process.env.SUPER_ADMIN_IDS = previous;
});

function call(method: string, url: string, body = {}, gate = false, target = router) {
  return new Promise<number>((resolve, reject) => {
    const req = { method, url, path: url, query: { date }, body, user: { workspaceId: school, userId } } as unknown as Request;
    const res = {
      locals: {},
      status: (code: number) => ({ json: () => resolve(code) }),
    } as unknown as Response;
    const next: NextFunction = (err) => {
      if (err && !err.statusCode) reject(err);
      else resolve(err?.statusCode ?? (gate ? 200 : 404));
    };
    if (gate) requirePlan(req, res, next);
    else target(req, res, next);
  });
}
const staff = (method: string, url = "/", body = {}) => call(method, url, body, false, register);

test("Non-super admins cannot list workspaces, manage plans", async () => {
  process.env.SUPER_ADMIN_IDS = "";
  expect(await call("GET", "/devices")).toBe(403);
  expect(await call("GET", "/")).toBe(403);
  expect(await call("PATCH", "/" + school)).toBe(403);
  expect(await call("PUT", "/price", { monthlyPrice: 5000 })).toBe(403);
});

test("Super Admin sets one whole monthly price for Basic", async () => {
  const save = jest.spyOn(mongoose.model("PlanPrice"), "findOneAndUpdate").mockResolvedValue({} as never);
  for (const monthlyPrice of [0, -5, 10.5, "5000", 10_000_001]) {
    expect(await call("PUT", "/price", { monthlyPrice })).toBe(400);
  }
  expect(save).not.toHaveBeenCalled();
  expect(await call("PUT", "/price", { monthlyPrice: 5000 })).toBe(200);
  expect(save).toHaveBeenCalledWith({ _id: "BASIC" }, { $set: { monthlyPrice: 5000, changedBy: userId } }, expect.objectContaining({ upsert: true }));
});

test("Super Admin routes no longer expose teacher attendance", async () => {
  expect(await call("GET", "/" + school + "/teacher-attendance")).toBe(404);
  expect(await call("POST", "/" + school + "/teacher-attendance", day)).toBe(404);
});

test("A workspace admin who is not a Super Admin can open the register", async () => {
  process.env.SUPER_ADMIN_IDS = "";
  jest.spyOn(Teacher, "find").mockReturnValue({
    select: () => ({ sort: () => ({ lean: async () => [] }) }),
  } as never);
  jest.spyOn(attendance, "find").mockReturnValue({ lean: async () => [] } as never);
  expect(await call("GET", "/school/teacher-attendance", {}, true)).toBe(200);
  expect(await staff("GET")).toBe(200);
});

test("The register needs active School access and ignores other workspaces", async () => {
  expect(await call("POST", "/school/teacher-attendance", { ...day, workspaceId: entry }, true)).toBe(403);
  jest.spyOn(Workspace, "findById").mockReturnValue({ lean: async () => ({ ...workspace, schoolEnabled: false }) } as never);
  expect(await call("GET", "/school/teacher-attendance", {}, true)).toBe(403);
});

test("Plan gate blocks direct module access and nested enrollment", async () => {
  for (const url of ["/gym/members", "/school/gym/sessions", "/barber/services", "/school/barber/appointments"]) {
    expect(await call("GET", url, {}, true)).toBe(403);
  }
  expect(await call("POST", "/school/students", { gymMembership: { enabled: true } }, true)).toBe(403);
  expect(await call("GET", "/school/students", {}, true)).toBe(200);
});

test("Saving marks the workspace's own teachers and records the actor", async () => {
  const count = jest.spyOn(Teacher, "countDocuments").mockResolvedValue(1 as never);
  const write = jest.spyOn(attendance, "bulkWrite").mockResolvedValue({} as never);
  jest.spyOn(attendance, "find").mockReturnValue({ lean: async () => [] } as never);
  expect(await staff("POST", "/", day)).toBe(200);
  expect(count).toHaveBeenCalledWith({ _id: { $in: [teacherId] }, workspaceId: school });
  expect(write).toHaveBeenCalledWith([{ updateOne: {
    filter: { workspaceId: school, date, teacherId },
    update: { $set: { status: "PRESENT", markedBy: userId } },
    upsert: true,
  } }]);
});

test("Foreign teacher, invalid date, repeated teacher and unknown fields are rejected", async () => {
  const write = jest.spyOn(attendance, "bulkWrite").mockResolvedValue({} as never);
  jest.spyOn(Teacher, "countDocuments").mockResolvedValue(0 as never);
  expect(await staff("POST", "/", { ...day, date: "2027-02-30" })).toBe(400);
  expect(await staff("POST", "/", { date, records: [] })).toBe(400);
  expect(await staff("POST", "/", { date, records: [mark, mark] })).toBe(400);
  expect(await staff("POST", "/", { ...day, workspaceId: entry })).toBe(400);
  expect(await staff("POST", "/", day)).toBe(404);
  expect(write).not.toHaveBeenCalled();
});

test("Daily roster scopes teachers and records to the signed-in workspace", async () => {
  const teachers = jest.spyOn(Teacher, "find").mockReturnValue({
    select: () => ({ sort: () => ({ lean: async () => [] }) }),
  } as never);
  const list = jest.spyOn(attendance, "find").mockReturnValue({ lean: async () => [] } as never);
  expect(await staff("GET")).toBe(200);
  expect(teachers).toHaveBeenCalledWith({ workspaceId: school });
  expect(list).toHaveBeenCalledWith({ workspaceId: school, date });
});

test("Removal only affects an entry in the signed-in workspace", async () => {
  const remove = jest.spyOn(attendance, "findOneAndDelete").mockResolvedValueOnce(mark as never).mockResolvedValue(null);
  expect(await staff("DELETE", "/" + entry)).toBe(200);
  expect(remove).toHaveBeenCalledWith({ _id: entry, workspaceId: school });
  expect(await staff("DELETE", "/" + entry)).toBe(404);
  expect(await staff("DELETE", "/bad")).toBe(400);
});

test("Activation writes plan flags once and rejects stale or invalid requests", async () => {
  const update = jest.spyOn(Workspace, "findOneAndUpdate").mockReturnValue({
    lean: async () => workspace,
  } as never);
  const cancel = jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 0 } as never);
  const change = { action: "ACTIVATE", plan: "BASIC", months: 1, revision: 0 };
  expect(await call("PATCH", "/" + school, change)).toBe(200);
  expect(update).toHaveBeenCalledWith(
    { _id: school, subscription: null },
    { $set: {
      schoolEnabled: true, gymEnabled: true, barberEnabled: true,
      subscription: expect.objectContaining({ changedBy: userId, revision: 1, plan: "BASIC" }),
    } },
    expect.objectContaining({ runValidators: true }),
  );
  expect(await call("PATCH", "/" + school, { ...change, revision: 2 })).toBe(409);
  expect(await call("PATCH", "/" + school, { ...change, months: 0 })).toBe(400);
  expect(await call("PATCH", "/" + school, { ...change, plan: "PREMIUM" })).toBe(400);
  expect(update).toHaveBeenCalledTimes(1);
  // Reminders still waiting for the old expiry are cancelled once, by the change that succeeded.
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(cancel.mock.calls[0][0]).toMatchObject({ workspaceId: school, sourceType: "subscription", status: "PENDING" });
});
