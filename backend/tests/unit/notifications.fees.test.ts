import mongoose from "mongoose";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Invoice } from "../../src/modules/school/invoices/invoice.model";
import { FeePayment } from "../../src/modules/school/invoices/payment.model";
import { Student } from "../../src/modules/school/students/student.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import { NotificationSettings } from "../../src/modules/notifications/notificationSettings.model";
import { queueFeeRemindersJob } from "../../src/jobs/queueFeeReminders.job";
import { recordFeePayment } from "../../src/modules/school/invoices/invoice.service";
import { InvoiceStatus } from "../../src/common/constants/invoiceStatus";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationStatus } from "../../src/common/constants/notificationStatus";
import { PaymentMethod } from "../../src/common/constants/paymentMethod";

describe("Fee payment reminders", () => {
  const wsId = new mongoose.Types.ObjectId();

  test("queues upcoming (3d, 1d) and overdue reminders with org name and separate channel eventIds", async () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(Workspace, "find").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue([{ _id: wsId, name: "Crescent School" }]),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);

    const inv3d = {
      _id: new mongoose.Types.ObjectId(),
      invoiceNumber: "INV-001",
      amountDue: 5000,
      amountPaid: 1000,
      status: InvoiceStatus.PARTIAL,
      dueDate: new Date("2026-12-30T05:00:00.000Z"), // +3 days from 27th PKT
      studentId: {
        _id: new mongoose.Types.ObjectId(),
        name: "Hassan",
        guardianName: "Imran",
        guardianPhone: "03001112233",
        guardianEmail: "imran@example.com",
      },
    };
    const invOverdue = {
      _id: new mongoose.Types.ObjectId(),
      invoiceNumber: "INV-002",
      amountDue: 3000,
      amountPaid: 0,
      status: InvoiceStatus.OVERDUE,
      dueDate: new Date("2026-12-20T05:00:00.000Z"),
      studentId: {
        _id: new mongoose.Types.ObjectId(),
        name: "Zara",
        guardianName: "Sana",
        guardianPhone: "03219998877",
      },
    };

    jest.spyOn(Invoice, "find").mockReturnValue({
      populate: jest.fn().mockResolvedValue([inv3d, invOverdue]),
    } as any);

    const upsertSpy = jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValue({} as any);

    const now = new Date("2026-12-27T04:00:00.000Z"); // 09:00 PKT
    const stats = await queueFeeRemindersJob(now);

    expect(stats.checked).toBe(2);
    expect(stats.queued).toBe(3); // inv3d WA + Email, invOverdue WA

    const eventIds = upsertSpy.mock.calls.map((c) => (c[0] as any).eventId);
    expect(eventIds).toEqual([
      `fee:${inv3d._id.toString()}:before:3d:${NotificationChannel.WHATSAPP}`,
      `fee:${inv3d._id.toString()}:before:3d:${NotificationChannel.EMAIL}`,
      `fee:${invOverdue._id.toString()}:overdue:${NotificationChannel.WHATSAPP}`,
    ]);
    const firstInsert = (upsertSpy.mock.calls[0][1] as any).$setOnInsert;
    expect(firstInsert.templateParams[0]).toBe("Crescent School");
    expect(firstInsert.sourceType).toBe("invoice");
    expect(firstInsert.stageKey).toBe("before:3d");
  });

  test("skips overdue reminder when overdueEnabled is false", async () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(Workspace, "find").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue([{ _id: wsId, name: "Crescent School" }]),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        fees: {
          whatsappEnabled: true,
          emailEnabled: false,
          daysBefore: [3, 1],
          overdueEnabled: false,
        },
      }),
    } as any);
    jest.spyOn(Invoice, "find").mockReturnValue({
      populate: jest.fn().mockResolvedValue([
        {
          _id: new mongoose.Types.ObjectId(),
          invoiceNumber: "INV-003",
          amountDue: 4000,
          amountPaid: 0,
          status: InvoiceStatus.OVERDUE,
          dueDate: new Date("2026-12-10T05:00:00.000Z"),
          studentId: {
            _id: new mongoose.Types.ObjectId(),
            name: "Bilal",
            guardianName: "Asad",
            guardianPhone: "03001112233",
          },
        },
      ]),
    } as any);
    const upsertSpy = jest.spyOn(Notification, "findOneAndUpdate");

    const stats = await queueFeeRemindersJob(new Date("2026-12-27T04:00:00.000Z"));
    expect(stats.queued).toBe(0);
    expect(upsertSpy).not.toHaveBeenCalled();
  });

  test("recordFeePayment cancels pending reminders when invoice becomes PAID", async () => {
    const invoiceId = new mongoose.Types.ObjectId();
    const studentId = new mongoose.Types.ObjectId();
    const fakeInvoice = {
      _id: invoiceId,
      studentId,
      amountDue: 5000,
      amountPaid: 2000,
      status: InvoiceStatus.PARTIAL,
      save: jest.fn().mockResolvedValue(true),
    };
    jest
      .spyOn(Invoice, "findOne")
      .mockResolvedValueOnce(fakeInvoice as any)
      .mockReturnValueOnce({
        sort: () => ({
          select: () => ({
            lean: jest.fn().mockResolvedValue({ status: InvoiceStatus.PAID }),
          }),
        }),
      } as any);
    const studentUpdateSpy = jest
      .spyOn(Student, "updateOne")
      .mockResolvedValue({ modifiedCount: 1 } as any);
    jest.spyOn(FeePayment, "countDocuments").mockResolvedValue(5);
    jest.spyOn(FeePayment, "create").mockResolvedValue({ _id: new mongoose.Types.ObjectId() } as any);
    const cancelSpy = jest
      .spyOn(Notification, "updateMany")
      .mockResolvedValue({ modifiedCount: 2 } as any);

    await recordFeePayment({
      workspaceId: wsId.toString(),
      invoiceId: invoiceId.toString(),
      amount: 3000,
      method: PaymentMethod.CASH,
    });

    expect(fakeInvoice.status).toBe(InvoiceStatus.PAID);
    expect(studentUpdateSpy).toHaveBeenCalledWith(
      { _id: studentId.toString(), workspaceId: wsId.toString() },
      { $set: { feeStatus: "Paid" } }
    );
    expect(cancelSpy).toHaveBeenCalledWith(
      {
        workspaceId: wsId.toString(),
        sourceType: "invoice",
        sourceId: invoiceId,
        status: NotificationStatus.PENDING,
      },
      expect.objectContaining({
        $set: expect.objectContaining({ status: NotificationStatus.CANCELLED }),
      })
    );
  });
});
