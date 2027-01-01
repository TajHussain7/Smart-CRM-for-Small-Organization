import mongoose from "mongoose";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Student } from "../../src/modules/school/students/student.model";
import { Invoice } from "../../src/modules/school/invoices/invoice.model";
import * as invoiceNumbers from "../../src/common/utils/invoiceNumber";
import { generateMonthlyInvoicesJob } from "../../src/jobs/generateMonthlyInvoices.job";
import { markOverdueInvoicesJob } from "../../src/jobs/markOverdueInvoices.job";

const id = () => new mongoose.Types.ObjectId();
const active = { plan: "BASIC", status: "ACTIVE", expiresAt: new Date("2027-12-31T18:59:59Z"), revision: 1 };
const school = { schoolEnabled: true, gymEnabled: true, barberEnabled: true };

function mockData(workspaces: object[], students: object[] = [], invoiced: unknown[] = []) {
  jest.spyOn(Workspace, "find").mockReturnValue({
    select: () => ({ lean: jest.fn().mockResolvedValue(workspaces) }),
  } as any);
  jest.spyOn(Invoice, "findOne").mockReturnValue({
    sort: () => ({ select: () => ({ lean: jest.fn().mockResolvedValue(null) }) }),
  } as any);
  jest.spyOn(Invoice, "distinct").mockResolvedValue(invoiced as any);
  jest.spyOn(invoiceNumbers, "nextInvoiceNumber").mockResolvedValue("INV-202702-0001");
  return {
    find: jest.spyOn(Student, "find").mockResolvedValue(students as any),
    create: jest.spyOn(Invoice, "create").mockResolvedValue({} as any),
  };
}

describe("Automatic monthly invoices", () => {
  test("starts with the 1st in the app time zone and uses each student's fee", async () => {
    const student = { _id: id(), monthlyFee: 4500 };
    const { create } = mockData([{ _id: id(), ...school, subscription: active }], [student]);

    // 31 January 23:59 and 1 February 00:10 in Karachi are both 31 January in UTC.
    await generateMonthlyInvoicesJob(new Date("2027-01-31T18:59:00Z"));
    expect(create).not.toHaveBeenCalled();
    const result = await generateMonthlyInvoicesJob(new Date("2027-01-31T19:10:00Z"));

    expect(result).toEqual({ workspaces: 1, created: 1 });
    expect(create.mock.calls[0][0]).toMatchObject({
      studentId: student._id, month: 2, year: 2027, amountDue: 4500, amountPaid: 0, status: "PENDING",
    });
  });

  test("keeps trying until the due date and stops after it", async () => {
    const { create } = mockData([{ _id: id(), ...school, subscription: active }], [{ _id: id(), monthlyFee: 100 }]);
    await generateMonthlyInvoicesJob(new Date("2027-02-11T05:00:00Z"));
    expect(create).not.toHaveBeenCalled();
    await generateMonthlyInvoicesJob(new Date("2027-02-10T05:00:00Z"));
    expect(create).toHaveBeenCalledTimes(1);
  });

  test("skips students who already have this month's invoice", async () => {
    const done = { _id: id(), monthlyFee: 100 };
    const missing = { _id: id(), monthlyFee: 200 };
    const { create } = mockData([{ _id: id(), ...school, subscription: active }], [done, missing], [done._id]);
    await generateMonthlyInvoicesJob(new Date("2027-02-03T05:00:00Z"));
    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0][0]).toMatchObject({ studentId: missing._id });
  });

  test("leaves out inactive plans and continues after one school fails", async () => {
    jest.spyOn(console, "error").mockImplementation(() => {});
    const good = id();
    const { find, create } = mockData([
      { _id: id(), ...school, subscription: { ...active, expiresAt: new Date("2027-01-31T18:59:59Z") } },
      { _id: id(), ...school, subscription: { ...active, status: "SUSPENDED" } },
      { _id: id(), ...school, schoolEnabled: false },
      { _id: id(), ...school, subscription: active },
      { _id: good, ...school, subscription: active },
    ], [{ _id: id(), monthlyFee: 100 }]);
    find.mockRejectedValueOnce(new Error("offline"));

    const result = await generateMonthlyInvoicesJob(new Date("2027-02-01T05:00:00Z"));

    expect(result).toEqual({ workspaces: 1, created: 1 });
    expect(find).toHaveBeenCalledTimes(2);
    expect(create.mock.calls[0][0]).toMatchObject({ workspaceId: String(good) });
  });
});

describe("Overdue invoices", () => {
  test.each([
    ["server clock in UTC", "2027-02-10T00:00:00Z"],
    ["server clock in Karachi", "2027-02-09T19:00:00Z"],
  ])("become overdue the day after the due date, %s", async (_name, stored) => {
    const update = jest.spyOn(Invoice, "updateMany").mockResolvedValue({} as any);
    const isOverdue = async (now: string) => {
      await markOverdueInvoicesJob(new Date(now));
      const filter = update.mock.calls.at(-1)![0] as any;
      return new Date(stored) < filter.dueDate.$lt;
    };
    expect(await isOverdue("2027-02-10T00:05:00Z")).toBe(false);
    expect(await isOverdue("2027-02-10T18:59:00Z")).toBe(false); // 23:59 on the 10th
    expect(await isOverdue("2027-02-10T19:05:00Z")).toBe(true); // 00:05 on the 11th
  });
});
