import mongoose from "mongoose";
import { env } from "../../src/config/env";
import { sendNotification } from "../../src/modules/notifications/notification.service";
import { buildNotificationEmail } from "../../src/modules/email/templates/notification.template";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationType } from "../../src/common/constants/notificationType";
import { Notification } from "../../src/modules/notifications/notification.model";
import { NotificationSettings } from "../../src/modules/notifications/notificationSettings.model";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { scheduleAbsenceNotifications } from "../../src/modules/school/attendance/attendance.service";

describe("Email notification channel (Brevo HTTPS API)", () => {
  const originalEnv = process.env;
  const originalBrevoKey = env.brevoApiKey;
  const originalBrevoSender = env.brevoSenderEmail;

  beforeEach(() => {
    process.env = { ...originalEnv };
    env.brevoApiKey = "test-brevo-key";
    env.brevoSenderEmail = "alerts@example.com";
  });

  afterAll(() => {
    process.env = originalEnv;
    env.brevoApiKey = originalBrevoKey;
    env.brevoSenderEmail = originalBrevoSender;
  });

  test("builds HTML and text email with organization name and escaped HTML", () => {
    const email = buildNotificationEmail({
      organizationName: "Al-Noor <School>",
      title: "Fee Reminder",
      recipientName: "Tariq",
      message: "Your invoice is due soon.",
    });
    expect(email.subject).toBe("Al-Noor <School> — Fee Reminder");
    expect(email.html).toContain("Al-Noor &lt;School&gt;");
    expect(email.html).toContain("Your invoice is due soon.");
    expect(email.text).toContain("Al-Noor <School>");
  });

  test("sends email via Brevo HTTPS API when EMAIL_NOTIFICATION_PROVIDER=brevo", async () => {
    process.env.EMAIL_NOTIFICATION_PROVIDER = "brevo";
    const mockFetch = jest.spyOn(global, "fetch").mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ messageId: "<brevo-msg-1>" }),
    } as Response);

    const res = await sendNotification({
      to: "PARENT@EXAMPLE.COM",
      channel: NotificationChannel.EMAIL,
      type: NotificationType.FEE_REMINDER,
      recipientName: "Parent",
      message: "Fee due soon",
      subject: "Oak School — Fee Reminder",
      htmlBody: "<p>Fee due soon</p>",
    });

    expect(res).toEqual({ success: true, messageId: "<brevo-msg-1>" });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect((init?.headers as Record<string, string>)["api-key"]).toBe("test-brevo-key");
    const parsed = JSON.parse(String(init?.body));
    expect(parsed.to).toEqual([{ email: "parent@example.com" }]);
    expect(parsed.subject).toBe("Oak School — Fee Reminder");
  });

  test("keeps mock mode safe for email when WHATSAPP_NOTIFICATION_PROVIDER=mock and override unset", async () => {
    process.env.WHATSAPP_NOTIFICATION_PROVIDER = "mock";
    delete process.env.EMAIL_NOTIFICATION_PROVIDER;
    const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
    const fetchSpy = jest.spyOn(global, "fetch");

    const res = await sendNotification({
      to: "parent@example.com",
      channel: NotificationChannel.EMAIL,
      type: NotificationType.FEE_REMINDER,
      recipientName: "Parent",
      message: "Fee due soon",
    });

    expect(res.success).toBe(true);
    expect(res.messageId).toMatch(/^mock-/);
    expect(fetchSpy).not.toHaveBeenCalled();
    logSpy.mockRestore();
  });

  test("attendance schedules both WHATSAPP and EMAIL with separate eventIds when email present", async () => {
    const wsId = new mongoose.Types.ObjectId().toString();
    const studentId = new mongoose.Types.ObjectId();
    const attId = new mongoose.Types.ObjectId();

    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({ lean: jest.fn().mockResolvedValue({ name: "Star Academy" }) }),
    } as any);
    const upsertSpy = jest.spyOn(Notification, "findOneAndUpdate").mockResolvedValue({} as any);

    await scheduleAbsenceNotifications(
      wsId,
      {
        _id: studentId,
        name: "Amina",
        guardianName: "Sadia",
        guardianPhone: "03001234567",
        guardianEmail: "sadia@example.com",
      },
      attId,
      "2026-12-27"
    );

    expect(upsertSpy).toHaveBeenCalledTimes(2);
    const eventIds = upsertSpy.mock.calls.map((c) => (c[0] as any).eventId);
    expect(eventIds).toEqual([
      `att-absent:${studentId.toString()}:2026-12-27:WHATSAPP`,
      `att-absent:${studentId.toString()}:2026-12-27:EMAIL`,
    ]);
  });

  test("attendance skips EMAIL when guardianEmail is missing", async () => {
    const wsId = new mongoose.Types.ObjectId().toString();
    const studentId = new mongoose.Types.ObjectId();
    const attId = new mongoose.Types.ObjectId();

    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({ lean: jest.fn().mockResolvedValue({ name: "Star Academy" }) }),
    } as any);
    const upsertSpy = jest.spyOn(Notification, "findOneAndUpdate").mockResolvedValue({} as any);

    await scheduleAbsenceNotifications(
      wsId,
      {
        _id: studentId,
        name: "Amina",
        guardianName: "Sadia",
        guardianPhone: "03001234567",
      },
      attId,
      "2026-12-27"
    );

    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect((upsertSpy.mock.calls[0][0] as any).eventId).toMatch(/:WHATSAPP$/);
  });
});
