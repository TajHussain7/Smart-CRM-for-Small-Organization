import mongoose from "mongoose";
import { Admin } from "../../src/modules/auth/admin.model";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import { DEFAULT_NOTIFICATION_SETTINGS, isChannelEnabled } from "../../src/modules/notifications/notificationSettings.model";
import { NotificationType } from "../../src/common/constants/notificationType";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { queueSubscriptionRemindersJob, reminderStage } from "../../src/jobs/queueSubscriptionReminders.job";

const end = new Date("2027-01-31T23:59:59.999+05:00");

test.each([
  ["2027-01-28T23:00:00+05:00", null, null],
  ["2027-01-29T08:55:00+05:00", null, null],
  ["2027-01-29T09:00:00+05:00", "before:2d", "in 2 days"],
  // Missed on the 29th, so sent when the server is back.
  ["2027-01-30T03:00:00+05:00", null, null],
  ["2027-01-30T10:00:00+05:00", "before:2d", "tomorrow"],
  ["2027-01-31T17:55:00+05:00", "before:2d", "today"],
  ["2027-01-31T18:00:00+05:00", "before:6h", "in less than 6 hours"],
  ["2027-01-31T23:55:00+05:00", "before:6h", "in less than 6 hours"],
  ["2027-02-01T00:00:00+05:00", null, null],
])("At %s the reminder is %s", (at, stageKey, statusLabel) => {
  expect(reminderStage(end, new Date(at))).toEqual(stageKey && { stageKey, statusLabel });
});

describe("Queueing", () => {
  const workspaceId = new mongoose.Types.ObjectId();

  function setup(phone: string) {
    jest.spyOn(Workspace, "find").mockReturnValue({
      select: () => ({
        lean: async () => [{
          _id: workspaceId, name: "City School", ownerName: "Old name", ownerEmail: "old@example.com",
          subscription: { plan: "BASIC", status: "ACTIVE", expiresAt: end, revision: 1 },
        }],
      }),
    } as any);
    jest.spyOn(Admin, "findOne").mockReturnValue({
      sort: () => ({ select: () => ({ lean: async () => ({ name: "Sana", email: "sana@example.com", phone }) }) }),
    } as any);
    return jest.spyOn(Notification, "findOneAndUpdate").mockReset().mockResolvedValue({} as any);
  }

  test("The owner gets an email and a WhatsApp message with the end date", async () => {
    const upsert = setup("03001234567");
    expect(await queueSubscriptionRemindersJob(new Date("2027-01-29T09:00:00+05:00"))).toEqual({ checked: 1, queued: 2 });
    const [email, whatsapp] = upsert.mock.calls.map(call => (call[1] as any).$setOnInsert);
    expect(email).toMatchObject({
      type: "Subscription Reminder", channel: "EMAIL", contact: "sana@example.com",
      eventId: `sub:${end.toISOString()}:before:2d:EMAIL`, sourceType: "subscription",
    });
    expect(email.subject).toContain("ends in 2 days");
    expect(email.message).toContain("City School ends in 2 days. Valid until: 31 Jan 2027, 11:59");
    expect(whatsapp).toMatchObject({ channel: "WHATSAPP", contact: "923001234567", templateName: "crm_subscription_reminder" });
    expect(whatsapp.templateParams).toHaveLength(5);
  });

  test("Without a phone number only the email is queued", async () => {
    const upsert = setup("");
    expect((await queueSubscriptionRemindersJob(new Date("2027-01-31T18:00:00+05:00"))).queued).toBe(1);
    expect((upsert.mock.calls[0][0] as any).eventId).toBe(`sub:${end.toISOString()}:before:6h:EMAIL`);
  });
});

test("Notification switches do not stop subscription reminders", () => {
  for (const channel of [NotificationChannel.EMAIL, NotificationChannel.WHATSAPP]) {
    expect(isChannelEnabled(DEFAULT_NOTIFICATION_SETTINGS, NotificationType.SUBSCRIPTION_REMINDER, channel)).toBe(true);
  }
});
