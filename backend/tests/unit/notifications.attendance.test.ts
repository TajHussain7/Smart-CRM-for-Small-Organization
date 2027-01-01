import { normalizePhoneNumber, isValidWhatsAppPhone } from "../../src/common/utils/phoneNormalize";
import {
  getDateStringInTimezone,
  parseLocalDateTimeToUtc,
  diffCalendarDaysInTimezone,
} from "../../src/common/utils/timezone";
import {
  sanitizeTemplateParam,
  buildAttendanceAbsentTemplate,
  WHATSAPP_TEMPLATE_NAMES,
} from "../../src/modules/notifications/whatsappTemplates";
import { sendNotification } from "../../src/modules/notifications/notification.service";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationType } from "../../src/common/constants/notificationType";
import { NotificationStatus } from "../../src/common/constants/notificationStatus";
import { Notification } from "../../src/modules/notifications/notification.model";
import { NotificationSettings } from "../../src/modules/notifications/notificationSettings.model";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { enqueueNotification } from "../../src/modules/notifications/notificationQueue.service";
import {
  scheduleAbsenceNotifications,
  markAttendance,
  bulkMarkAttendance,
  updateAttendance,
} from "../../src/modules/school/attendance/attendance.service";
import { Attendance } from "../../src/modules/school/attendance/attendance.model";
import { Student } from "../../src/modules/school/students/student.model";
import { AttendanceStatus } from "../../src/common/constants/attendanceStatus";
import {
  recoverStuckNotifications,
  sendPendingAlertsJob,
} from "../../src/jobs/sendPendingAlerts.job";
import mongoose from "mongoose";

describe("Phone normalization (default country code 92)", () => {
  test("normalizes Pakistani local and international formats", () => {
    expect(normalizePhoneNumber("0300-1234567", "92")).toBe("923001234567");
    expect(normalizePhoneNumber("+92 300 1234567", "92")).toBe("923001234567");
    expect(normalizePhoneNumber("00923001234567", "92")).toBe("923001234567");
    expect(normalizePhoneNumber("3001234567", "92")).toBe("923001234567");
    expect(normalizePhoneNumber("923001234567", "92")).toBe("923001234567");
  });

  test("rejects invalid phone numbers", () => {
    expect(isValidWhatsAppPhone("12345", "92")).toBe(false);
    expect(isValidWhatsAppPhone("", "92")).toBe(false);
    expect(isValidWhatsAppPhone("03001234567", "92")).toBe(true);
  });
});

describe("Timezone utilities (Asia/Karachi)", () => {
  test("converts Asia/Karachi local date/time to exact UTC instant", () => {
    const utc = parseLocalDateTimeToUtc("2026-12-27", "14:30", "Asia/Karachi");
    expect(utc?.toISOString()).toBe("2026-12-27T09:30:00.000Z");
  });

  test("computes calendar day differences in Asia/Karachi", () => {
    // 2026-12-27 22:00 UTC is 2026-12-28 03:00 PKT
    const ref = new Date("2026-12-27T22:00:00.000Z");
    expect(getDateStringInTimezone(ref, "Asia/Karachi")).toBe("2026-12-28");
    const target = new Date("2026-12-31T05:00:00.000Z");
    expect(diffCalendarDaysInTimezone(target, ref, "Asia/Karachi")).toBe(3);
  });
});

describe("WhatsApp template builder & Meta Cloud API dispatcher", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test("sanitizes newlines and extra spaces for Meta template params", () => {
    expect(sanitizeTemplateParam("Hello\n\tWorld     Test")).toBe("Hello World Test");
    const tpl = buildAttendanceAbsentTemplate({
      organizationName: "Al-Noor Academy",
      guardianName: "Tariq Ahmed",
      studentName: "Ayesha",
      date: "27 Dec 2026",
    });
    expect(tpl.templateName).toBe(WHATSAPP_TEMPLATE_NAMES.ATTENDANCE_ABSENT);
    expect(tpl.templateParams).toEqual([
      "Al-Noor Academy",
      "Tariq Ahmed",
      "Ayesha",
      "27 Dec 2026",
    ]);
    expect(tpl.message).toContain("Al-Noor Academy");
  });

  test("sends Meta template payload when WHATSAPP_NOTIFICATION_PROVIDER=whatsapp", async () => {
    process.env.WHATSAPP_NOTIFICATION_PROVIDER = "whatsapp";
    process.env.WHATSAPP_API_URL = "https://graph.facebook.com/v21.0";
    process.env.WHATSAPP_PHONE_NUMBER_ID = "123456";
    process.env.WHATSAPP_API_TOKEN = "test-token";
    process.env.WHATSAPP_TEMPLATE_LANG = "en_US";

    const mockFetch = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ messages: [{ id: "wamid.123" }] }),
    } as Response);

    const res = await sendNotification({
      to: "0300-1234567",
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.ATTENDANCE_ALERT,
      recipientName: "Tariq",
      message: "fallback",
      templateName: "crm_attendance_absent",
      templateParams: ["Al-Noor", "Tariq", "Ayesha", "27 Dec 2026"],
    });

    expect(res).toEqual({ success: true, messageId: "wamid.123" });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://graph.facebook.com/v21.0/123456/messages");
    const parsedBody = JSON.parse(String(init?.body));
    expect(parsedBody).toEqual({
      messaging_product: "whatsapp",
      to: "923001234567",
      type: "template",
      template: {
        name: "crm_attendance_absent",
        language: { code: "en_US" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: "Al-Noor" },
              { type: "text", text: "Tariq" },
              { type: "text", text: "Ayesha" },
              { type: "text", text: "27 Dec 2026" },
            ],
          },
        ],
      },
    });
  });

  test("returns error when WhatsApp credentials missing in whatsapp mode", async () => {
    process.env.WHATSAPP_NOTIFICATION_PROVIDER = "whatsapp";
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_API_TOKEN;

    const res = await sendNotification({
      to: "03001234567",
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.ATTENDANCE_ALERT,
      recipientName: "Tariq",
      message: "hi",
    });

    expect(res.success).toBe(false);
    expect(res.error).toMatch(/credentials missing/i);
  });

  test("uses mock provider safely by default", async () => {
    process.env.WHATSAPP_NOTIFICATION_PROVIDER = "mock";
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = jest.spyOn(global, "fetch");

    const res = await sendNotification({
      to: "03001234567",
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.ATTENDANCE_ALERT,
      recipientName: "Tariq",
      message: "hi",
    });

    expect(res.success).toBe(true);
    expect(res.messageId).toMatch(/^mock-/);
    expect(fetchSpy).not.toHaveBeenCalled();
    logSpy.mockRestore();
  });
});

describe("Attendance absence scheduling & cancellation", () => {
  const wsId = new mongoose.Types.ObjectId().toString();
  const studentId = new mongoose.Types.ObjectId();
  const attendanceId = new mongoose.Types.ObjectId();

  test("schedules WhatsApp absence alert exactly 5 minutes later with $setOnInsert", async () => {
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({ lean: jest.fn().mockResolvedValue({ name: "Beacon School" }) }),
    } as any);
    const upsertSpy = jest.spyOn(Notification, "findOneAndUpdate").mockResolvedValue({} as any);

    const now = new Date("2026-12-27T08:00:00.000Z");
    await scheduleAbsenceNotifications(
      wsId,
      {
        _id: studentId,
        name: "Ali",
        guardianName: "Kamran",
        guardianPhone: "0301-5556677",
      },
      attendanceId,
      "2026-12-27",
      now
    );

    expect(upsertSpy).toHaveBeenCalledTimes(1);
    const [filter, update] = upsertSpy.mock.calls[0] as [any, any];
    expect(filter).toEqual({
      workspaceId: wsId,
      eventId: `att-absent:${studentId.toString()}:2026-12-27:WHATSAPP`,
    });
    expect(update.$setOnInsert).toBeDefined();
    expect(update.$setOnInsert.contact).toBe("923015556677");
    expect(update.$setOnInsert.scheduledFor.toISOString()).toBe("2026-12-27T08:05:00.000Z");
    expect(update.$setOnInsert.templateParams[0]).toBe("Beacon School");
    expect(update.$setOnInsert.sourceType).toBe("attendance");
    expect(update.$setOnInsert.sourceId).toEqual(attendanceId);
  });

  test("skips queueing when attendance WhatsApp toggle is disabled", async () => {
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        attendance: { whatsappEnabled: false, emailEnabled: false, delayMinutes: 5 },
      }),
    } as any);
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({ lean: jest.fn().mockResolvedValue({ name: "Beacon School" }) }),
    } as any);
    const upsertSpy = jest.spyOn(Notification, "findOneAndUpdate");

    await scheduleAbsenceNotifications(
      wsId,
      {
        _id: studentId,
        name: "Ali",
        guardianName: "Kamran",
        guardianPhone: "0301-5556677",
      },
      attendanceId,
      "2026-12-27"
    );

    expect(upsertSpy).not.toHaveBeenCalled();
  });

  test("bulkMarkAttendance saves a class in one write and cancels stale absence alerts", async () => {
    const other = new mongoose.Types.ObjectId();
    jest.spyOn(Student, "find").mockResolvedValue([{ _id: studentId }, { _id: other }] as any);
    const write = jest.spyOn(Attendance, "bulkWrite").mockResolvedValue({} as any);
    const saved = [studentId, other].map((id) => ({
      _id: new mongoose.Types.ObjectId(),
      studentId: { _id: id },
      status: AttendanceStatus.PRESENT,
    }));
    jest.spyOn(Attendance, "find").mockReturnValue({
      populate: jest.fn().mockResolvedValue(saved),
    } as any);
    const cancelSpy = jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 0 } as any);

    await bulkMarkAttendance({
      workspaceId: wsId,
      date: "2026-12-27",
      records: [studentId, other].map((id) => ({
        studentId: id.toString(),
        status: AttendanceStatus.PRESENT,
      })),
    });

    expect(write).toHaveBeenCalledTimes(1);
    expect(write.mock.calls[0][0]).toHaveLength(2);
    expect(cancelSpy).toHaveBeenCalledWith(
      expect.objectContaining({ sourceId: { $in: saved.map((item) => item._id) } }),
      expect.anything()
    );
  });

  test("bulkMarkAttendance saves nothing when a student is not in the workspace", async () => {
    jest.spyOn(Student, "find").mockResolvedValue([{ _id: studentId }] as any);
    const write = jest.spyOn(Attendance, "bulkWrite").mockResolvedValue({} as any);

    await expect(
      bulkMarkAttendance({
        workspaceId: wsId,
        date: "2026-12-27",
        records: [studentId, new mongoose.Types.ObjectId()].map((id) => ({
          studentId: id.toString(),
          status: AttendanceStatus.PRESENT,
        })),
      })
    ).rejects.toThrow("Student not found");
    expect(write).not.toHaveBeenCalled();
  });

  test("markAttendance cancels pending absence alerts when changed to PRESENT", async () => {
    jest.spyOn(Student, "findOne").mockResolvedValue({ _id: studentId, name: "Ali" } as any);
    jest.spyOn(Attendance, "findOneAndUpdate").mockReturnValue({
      populate: jest.fn().mockResolvedValue({ _id: attendanceId, status: AttendanceStatus.PRESENT }),
    } as any);
    const cancelSpy = jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 1 } as any);

    await markAttendance({
      workspaceId: wsId,
      studentId: studentId.toString(),
      date: "2026-12-27",
      status: AttendanceStatus.PRESENT,
    });

    expect(cancelSpy).toHaveBeenCalledWith(
      {
        workspaceId: wsId,
        sourceType: "attendance",
        sourceId: attendanceId,
        status: NotificationStatus.PENDING,
      },
      expect.objectContaining({
        $set: expect.objectContaining({ status: NotificationStatus.CANCELLED }),
      })
    );
  });

  test("updateAttendance cancels pending alert when corrected to LEAVE", async () => {
    jest.spyOn(Attendance, "findOne").mockResolvedValue({ _id: attendanceId, studentId } as any);
    jest.spyOn(Attendance, "findOneAndUpdate").mockReturnValue({
      populate: jest.fn().mockResolvedValue({ _id: attendanceId, date: "2026-12-27" }),
    } as any);
    const cancelSpy = jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 1 } as any);

    await updateAttendance(wsId, attendanceId.toString(), { status: AttendanceStatus.LEAVE });
    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  test("enqueueNotification handles duplicate key error gracefully", async () => {
    jest.spyOn(Notification, "findOneAndUpdate").mockRejectedValue({ code: 11000 });
    const res = await enqueueNotification({
      workspaceId: wsId,
      module: "school",
      eventId: "dup-key",
      type: NotificationType.ATTENDANCE_ALERT,
      recipient: "Parent",
      contact: "03001234567",
      message: "msg",
      channel: NotificationChannel.WHATSAPP,
    });
    expect(res.queued).toBe(false);
    expect(res.reason).toBe("Duplicate eventId");
  });
});

describe("Pending alerts dispatcher reliability", () => {
  const wsId = new mongoose.Types.ObjectId();

  beforeEach(() => {
    jest.spyOn(Workspace, "findById").mockReturnValue({
      lean: jest.fn().mockResolvedValue({ _id: wsId, schoolEnabled: true }),
    } as never);
  });

  test("recovers stuck PROCESSING alerts older than timeout", async () => {
    const updateSpy = jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 2 } as any);
    const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

    const recovered = await recoverStuckNotifications(new Date("2026-12-27T08:30:00.000Z"));
    expect(recovered).toBe(2);
    expect(updateSpy).toHaveBeenCalledWith(
      {
        status: NotificationStatus.PROCESSING,
        lockedAt: { $lte: new Date("2026-12-27T08:20:00.000Z") },
      },
      expect.objectContaining({
        $set: expect.objectContaining({ status: NotificationStatus.PENDING }),
        $unset: { lockedAt: "" },
      })
    );
    warnSpy.mockRestore();
  });

  test("re-checks channel switch at send time and cancels disabled alert", async () => {
    jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 0 } as any);
    const fakeAlert = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: wsId,
      module: "school",
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.ATTENDANCE_ALERT,
      contact: "923001234567",
      recipient: "Tariq",
      message: "msg",
      retryCount: 0,
      status: NotificationStatus.PROCESSING,
      save: jest.fn().mockResolvedValue(true),
    };
    jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValueOnce(fakeAlert as any)
      .mockResolvedValueOnce(null);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        attendance: { whatsappEnabled: false, emailEnabled: true, delayMinutes: 5 },
      }),
    } as any);

    const stats = await sendPendingAlertsJob(new Date("2026-12-27T08:05:00.000Z"));
    expect(stats.cancelled).toBe(1);
    expect(fakeAlert.status).toBe(NotificationStatus.CANCELLED);
    expect(fakeAlert.save).toHaveBeenCalledTimes(1);
  });

  test("retries with backoff on failure and marks FAILED on max retries", async () => {
    process.env.WHATSAPP_NOTIFICATION_PROVIDER = "whatsapp";
    delete process.env.WHATSAPP_API_TOKEN;
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;

    jest.spyOn(Notification, "updateMany").mockResolvedValue({ modifiedCount: 0 } as any);
    const errSpy = jest.spyOn(console, "error").mockImplementation(() => {});

    const retryAlert = {
      _id: new mongoose.Types.ObjectId(),
      workspaceId: wsId,
      module: "school",
      channel: NotificationChannel.WHATSAPP,
      type: NotificationType.ATTENDANCE_ALERT,
      contact: "923001234567",
      recipient: "Tariq",
      message: "msg",
      retryCount: 0,
      status: NotificationStatus.PROCESSING,
      scheduledFor: undefined as Date | undefined,
      lastError: undefined as string | undefined,
      save: jest.fn().mockResolvedValue(true),
    };

    jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValueOnce(retryAlert as any)
      .mockResolvedValueOnce(null);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);

    const now = new Date("2026-12-27T08:05:00.000Z");
    const stats = await sendPendingAlertsJob(now);

    expect(stats.retried).toBe(1);
    expect(retryAlert.status).toBe(NotificationStatus.PENDING);
    expect(retryAlert.retryCount).toBe(1);
    expect(retryAlert.scheduledFor?.toISOString()).toBe("2026-12-27T08:07:00.000Z"); // +2 min backoff
    expect(retryAlert.lastError).toMatch(/credentials missing/i);
    errSpy.mockRestore();
  });
});
