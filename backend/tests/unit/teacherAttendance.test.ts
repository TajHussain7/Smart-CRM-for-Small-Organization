import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import router, { requirePlan } from "../../src/modules/subscriptions/routes";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Teacher } from "../../src/modules/school/teachers/teacher.model";
import { Admin } from "../../src/modules/auth/admin.model";

jest.mock("../../src/common/middleware/auth.middleware", () => ({
  authenticate: (_req: Request, _res: Response, next: NextFunction) => next(),
}));

const school = "1".repeat(24);
const teacherId = "2".repeat(24);
const userId = "3".repeat(24);
const entry = "4".repeat(24);
const path = "/" + school + "/teacher-attendance";
const date = "2027-01-01";
const row = { date, teacherId, status: "PRESENT" };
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

function call(method: string, url: string, body = {}, gate = false) {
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
    else router(req, res, next);
  });
}

test("Non-super admins cannot list workspaces, manage plans or read staff attendance", async () => {
  process.env.SUPER_ADMIN_IDS = "";
  expect(await call("GET", "/")).toBe(403);
  expect(await call("PATCH", "/" + school)).toBe(403);
  expect(await call("GET", path)).toBe(403);
});

test("Plan gate blocks direct module access and nested enrollment", async () => {
  for (const url of ["/gym/members", "/school/gym/sessions", "/barber/services", "/school/barber/appointments"]) {
    expect(await call("GET", url, {}, true)).toBe(403);
  }
  expect(await call("POST", "/school/students", { gymMembership: { enabled: true } }, true)).toBe(403);
  expect(await call("GET", "/school/students", {}, true)).toBe(200);
});

test("Attendance creation checks the selected school and records the actor", async () => {
  const exists = jest.spyOn(Teacher, "exists").mockResolvedValue({ _id: teacherId } as never);
  const create = jest.spyOn(attendance, "create").mockResolvedValue(row as never);
  expect(await call("POST", path, row)).toBe(201);
  expect(exists).toHaveBeenCalledWith({ _id: teacherId, workspaceId: school });
  expect(create).toHaveBeenCalledWith({ ...row, workspaceId: school, markedBy: userId });
});

test("Foreign teacher, invalid date and duplicate entry are rejected", async () => {
  jest.spyOn(Teacher, "exists").mockResolvedValueOnce(null).mockResolvedValue({ _id: teacherId } as never);
  jest.spyOn(attendance, "create").mockRejectedValue({ code: 11000 });
  expect(await call("POST", path, { ...row, date: "2027-02-30" })).toBe(400);
  expect(await call("POST", path, row)).toBe(404);
  expect(await call("POST", path, row)).toBe(409);
});

test("Daily roster scopes teachers and records to the chosen school", async () => {
  const teachers = jest.spyOn(Teacher, "find").mockReturnValue({
    select: () => ({ sort: () => ({ lean: async () => [] }) }),
  } as never);
  const list = jest.spyOn(attendance, "find").mockReturnValue({ lean: async () => [] } as never);
  expect(await call("GET", path)).toBe(200);
  expect(teachers).toHaveBeenCalledWith({ workspaceId: school });
  expect(list).toHaveBeenCalledWith({ workspaceId: school, date });
});

test("Updates and deletes only affect the attendance entry in the selected school", async () => {
  const update = jest.spyOn(attendance, "findOneAndUpdate").mockResolvedValue(row as never);
  const remove = jest.spyOn(attendance, "findOneAndDelete").mockResolvedValue(row as never);
  const url = path + "/" + entry;
  expect(await call("PATCH", url, { status: "LATE" })).toBe(200);
  expect(await call("PATCH", url, { status: "LATE", workspaceId: entry })).toBe(400);
  expect(await call("DELETE", url)).toBe(200);
  expect(update.mock.calls[0][0]).toEqual({ _id: entry, workspaceId: school });
  expect(remove).toHaveBeenCalledWith({ _id: entry, workspaceId: school });
});

test("Activation writes plan flags once and rejects stale or invalid requests", async () => {
  const update = jest.spyOn(Workspace, "findOneAndUpdate").mockReturnValue({
    lean: async () => workspace,
  } as never);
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
});
