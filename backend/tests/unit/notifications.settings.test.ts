import mongoose from "mongoose";
import { Admin } from "../../src/modules/auth/admin.model";
import { Workspace } from "../../src/modules/workspaces/workspace.model";
import { Notification } from "../../src/modules/notifications/notification.model";
import {
  NotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
} from "../../src/modules/notifications/notificationSettings.model";
import {
  updateNotificationSettingsForWorkspace,
  getNotificationSettingsResponse,
} from "../../src/modules/notifications/notificationSettings.service";
import { updateNotificationSettingsSchema } from "../../src/modules/notifications/notificationSettings.validation";
import { NotificationType } from "../../src/common/constants/notificationType";
import { NotificationChannel } from "../../src/common/constants/notificationChannel";
import { NotificationStatus } from "../../src/common/constants/notificationStatus";
import { ForbiddenError } from "../../src/common/errors";

describe("Notification Settings validation & owner access", () => {
  const wsId = new mongoose.Types.ObjectId().toString();
  const ownerId = new mongoose.Types.ObjectId().toString();
  const staffId = new mongoose.Types.ObjectId().toString();

  test("validates settings payload and deduplicates/sorts reminder arrays", () => {
    const res = updateNotificationSettingsSchema.safeParse({
      attendance: { delayMinutes: 10, whatsappEnabled: true },
      fees: { daysBefore: [1, 3, 1, 7], overdueEnabled: false },
      appointments: { hoursBefore: [2, 24, 2] },
    });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.fees?.daysBefore).toEqual([7, 3, 1]);
      expect(res.data.appointments?.hoursBefore).toEqual([24, 2]);
    }
  });

  test("rejects negative delayMinutes and invalid appointment hours", () => {
    const bad = updateNotificationSettingsSchema.safeParse({
      attendance: { delayMinutes: -5 },
      appointments: { hoursBefore: [0] },
    });
    expect(bad.success).toBe(false);
  });

  test("returns default settings and isOwner=false for non-owner admin", async () => {
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ name: "Oak School", ownerEmail: "owner@school.com" }),
      }),
    } as any);
    jest.spyOn(Admin, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ email: "staff@school.com", workspaceId: wsId }),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);

    const res = await getNotificationSettingsResponse(wsId, staffId);
    expect(res.meta.isOwner).toBe(false);
    expect(res.meta.organizationName).toBe("Oak School");
    expect(res.settings).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });

  test("rejects settings update from non-owner with ForbiddenError", async () => {
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ name: "Oak School", ownerEmail: "owner@school.com" }),
      }),
    } as any);
    jest.spyOn(Admin, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ email: "staff@school.com", workspaceId: wsId }),
      }),
    } as any);

    await expect(
      updateNotificationSettingsForWorkspace(wsId, staffId, {
        attendance: { delayMinutes: 15 },
      })
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  test("cancels disabled pending alerts and reschedules pending absence alerts when owner saves", async () => {
    jest.spyOn(Workspace, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ name: "Oak School", ownerEmail: "owner@school.com" }),
      }),
    } as any);
    jest.spyOn(Admin, "findById").mockReturnValue({
      select: () => ({
        lean: jest.fn().mockResolvedValue({ email: "owner@school.com", workspaceId: wsId }),
      }),
    } as any);
    jest.spyOn(NotificationSettings, "findOne").mockReturnValue({
      lean: jest.fn().mockResolvedValue(null),
    } as any);
    jest.spyOn(NotificationSettings, "findOneAndUpdate").mockResolvedValue({} as any);

    const cancelSpy = jest
      .spyOn(Notification, "updateMany")
      .mockResolvedValue({ modifiedCount: 2 } as any);

    const pendingAbsId = new mongoose.Types.ObjectId();
    const createdAt = new Date("2026-12-27T08:00:00.000Z");
    jest.spyOn(Notification, "find").mockReturnValue({
      select: jest.fn().mockResolvedValue([{ _id: pendingAbsId, createdAt }]),
    } as any);
    const updateOneSpy = jest
      .spyOn(Notification, "updateOne")
      .mockResolvedValue({ modifiedCount: 1 } as any);

    const res = await updateNotificationSettingsForWorkspace(wsId, ownerId, {
      attendance: { delayMinutes: 10 },
      fees: { whatsappEnabled: false, daysBefore: [1], overdueEnabled: false },
    });

    // Disabled fee whatsapp, overdue, and removed before:3d stage
    expect(cancelSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        workspaceId: wsId,
        status: NotificationStatus.PENDING,
        type: NotificationType.FEE_REMINDER,
        channel: NotificationChannel.WHATSAPP,
      }),
      expect.any(Object)
    );
    expect(cancelSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationType.FEE_REMINDER,
        stageKey: "overdue",
      }),
      expect.any(Object)
    );
    expect(cancelSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: NotificationType.FEE_REMINDER,
        stageKey: { $in: ["before:3d"] },
      }),
      expect.any(Object)
    );

    // Rescheduled pending absence alert to createdAt + 10 min
    expect(updateOneSpy).toHaveBeenCalledWith(
      { _id: pendingAbsId, status: NotificationStatus.PENDING },
      { $set: { scheduledFor: new Date("2026-12-27T08:10:00.000Z") } }
    );
    expect(res.reconciled.rescheduled).toBe(1);
    expect(res.reconciled.cancelled).toBeGreaterThanOrEqual(2);
  });
});
