import type { Request, Response, NextFunction, RequestHandler } from "express";
import { Installation, checkIn, deviceAnalytics, productionRelease } from "../../src/modules/subscriptions/deviceAnalytics";

const runtime = process.env.EXPO_ANDROID_RUNTIME || "71b0ada754ec29b9383d0cb6c64eb5d9e4f358f2";
const installationId = "1f13719d-7b70-4871-b0f3-21cc0e27270b";
const updateId = "01a2d02e-f2a4-76f7-9dbe-f889d4d7aa05";
const report = { installationId, version: "1.0.1", runtime, updateId };

function run(handler: RequestHandler, body = {}) {
  return new Promise<unknown>((resolve, reject) => {
    const res = { status: () => ({ json: resolve }) } as unknown as Response;
    handler({ body } as Request, res, reject as NextFunction);
  });
}

test("Repeated launches update one hashed installation without storing the original ID", async () => {
  const update = jest.spyOn(Installation, "updateOne").mockResolvedValue({} as never);
  await run(checkIn, { ...report, updateId: null });
  await run(checkIn, report);
  expect(update.mock.calls[0][0]).toEqual(update.mock.calls[1][0]);
  expect(JSON.stringify(update.mock.calls)).not.toContain(installationId);
  expect(update.mock.calls[1]).toEqual([
    { _id: expect.stringMatching(/^[a-f0-9]{64}$/) },
    { $set: { version: "1.0.1", runtime, updateId, lastSeen: expect.any(Date) } },
    { upsert: true },
  ]);
});

test("Bad IDs, extra identity fields and unrelated builds are rejected before writes", async () => {
  const update = jest.spyOn(Installation, "updateOne");
  for (const invalid of [{ installationId: "invalid" }, { email: "test" }, { runtime: "dev" }]) {
    await expect(run(checkIn, { ...report, ...invalid })).rejects.toMatchObject({ statusCode: 400 });
  }
  expect(update).not.toHaveBeenCalled();
});

test("Latest release comes from Expo's manifest, not the last device to check in", async () => {
  const body = new FormData();
  body.set("manifest", JSON.stringify({ id: updateId, createdAt: "2027-01-01T07:37:47.428Z", runtimeVersion: runtime }));
  const response = new Response(body);
  response.headers.set("content-type", response.headers.get("content-type")!.replace("form-data", "mixed"));
  jest.spyOn(global, "fetch").mockResolvedValue(response);
  expect(await productionRelease()).toMatchObject({ id: updateId });
});

test("A failed Expo lookup keeps counts but does not claim zero adoption", async () => {
  jest.spyOn(global, "fetch").mockRejectedValue(new Error("offline"));
  jest.spyOn(Installation, "aggregate").mockResolvedValue([{ total: 2, active: 1, updated: 0 }]);
  await expect(run(deviceAnalytics)).resolves.toMatchObject({
    data: { total: 2, active: 1, updated: null, pending: null, release: null },
  });
});
