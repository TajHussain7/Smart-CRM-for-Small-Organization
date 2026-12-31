import mongoose from "mongoose";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Member } from "../../src/modules/school/gym/members/member.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import { NotificationSettings } from "../../src/modules/notifications/notificationSettings.model";
import { queueMembershipRemindersJob } from "../../src/jobs/queueMembershipReminders.job";
import { renewMembership } from "../../src/modules/school/gym/members/member.service";
import { MembershipPlan } from "../../src/common/constants/membershipPlan";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationStatus } from "../../src/common/constants/notificationStatus";

describe("Gym membership renewal reminders", () => {
  const wsId = new mongoose.Types.ObjectId();

  test("queues 7d, 1d expiring soon and expired reminders with org name and unique channel eventIds", async () => {
    jest.spyOn(console, "log").mockImplementation(() => {});
    jest.spyOn(Workspace, "find").mockReturnValue({
      select: () => ({
        // An older Basic record still has its gym flag stored as off.
        lean: jest.fn().mockResolvedValue([{
          _id: wsId, name: "IronFit Gym", gymEnabled: false,
          subscription: { plan: "BASIC", status: "ACTIVE", expiresAt: new Date("2099-01-01"), revision: 1 },
        }]),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);

    const m7d = {
      _id: new mongoose.Types.ObjectId(),
      name: "Usman",
      phone: "03001234567",
      email: "usman@example.com",
      plan: MembershipPlan.STANDARD,
      expiryDate: new Date("2027-01-03T05:00:00.000Z"), // +7d from 27 Dec PKT
    };
    const mExpired = {
      _id: new mongoose.Types.ObjectId(),
      name: "Salman",
      phone: "03217654321",
      plan: MembershipPlan.PREMIUM,
      expiryDate: new Date("2026-12-20T05:00:00.000Z"),
    };

    jest.spyOn(Member, "find").mockResolvedValue([m7d, mExpired] as any);
    const upsertSpy = jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValue({} as any);

    const stats = await queueMembershipRemindersJob(
      new Date("2026-12-27T04:15:00.000Z")
    );
    expect(Workspace.find).toHaveBeenCalledWith({});
    expect(stats.checked).toBe(2);
    expect(stats.queued).toBe(3);

    const eventIds = upsertSpy.mock.calls.map((c) => (c[0] as any).eventId);
    expect(eventIds).toEqual([
      `mem:${m7d._id.toString()}:2027-01-03:before:7d:${NotificationChannel.WHATSAPP}`,
      `mem:${m7d._id.toString()}:2027-01-03:before:7d:${NotificationChannel.EMAIL}`,
      `mem:${mExpired._id.toString()}:2026-12-20:expired:${NotificationChannel.WHATSAPP}`,
    ]);
    expect((upsertSpy.mock.calls[0][1] as any).$setOnInsert.templateParams[0]).toBe(
      "IronFit Gym"
    );
  });

  test("renewMembership cancels pending expiry reminders and respects channel switches", async () => {
    const memberId = new mongoose.Types.ObjectId();
    const fakeMember = {
      _id: memberId,
      name: "Usman",
      phone: "03001234567",
      email: "usman@example.com",
      plan: MembershipPlan.STANDARD,
      expiryDate: new Date("2026-12-28T05:00:00.000Z"),
      save: jest.fn().mockResolvedValue(true),
      toObject: function () {
        return { _id: this._id, name: this.name, expiryDate: this.expiryDate };
      },
    };
    jest.spyOn(Member, "findOne").mockResolvedValue(fakeMember as any);
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ name: "IronFit Gym" }),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue({
        membership: {
          whatsappEnabled: true,
          emailEnabled: false,
          daysBefore: [7, 1],
          expiredEnabled: true,
        },
      }),
    } as any);
    const cancelSpy = jest
      .spyOn(Notification, "updateMany")
      .mockResolvedValue({ modifiedCount: 1 } as any);
    const upsertSpy = jest
      .spyOn(Notification, "findOneAndUpdate")
      .mockResolvedValue({} as any);

    await renewMembership(wsId.toString(), memberId.toString(), MembershipPlan.STANDARD);

    expect(cancelSpy).toHaveBeenCalledWith(
      {
        workspaceId: wsId.toString(),
        sourceType: "member",
        sourceId: memberId,
        status: NotificationStatus.PENDING,
      },
      expect.objectContaining({
        $set: expect.objectContaining({ status: NotificationStatus.CANCELLED }),
      })
    );
    // Only WhatsApp queued because emailEnabled=false
    expect(upsertSpy).toHaveBeenCalledTimes(1);
    expect((upsertSpy.mock.calls[0][0] as any).eventId).toMatch(/:WHATSAPP$/);
  });
});
