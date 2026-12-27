import { Admin } from "../auth/admin.model";
import { Workspace } from "../workspaces/workspace.model";
import { Notification } from "./notification.model";
import {
  NotificationSettings,
  PlainNotificationSettings,
  getEffectiveNotificationSettings,
} from "./notificationSettings.model";
import { UpdateNotificationSettingsInput } from "./notificationSettings.validation";
import { NotificationType } from "../../common/constants/notificationType";
import { NotificationChannel } from "../../common/constants/notificationChannel";
import { NotificationStatus } from "../../common/constants/notificationStatus";
import { ForbiddenError, NotFoundError } from "../../common/errors";
import { env } from "../../config/env";

const normalizeUniqueDesc = (values: number[]) =>
  Array.from(new Set(values)).sort((a, b) => b - a);

/**
 * Checks whether the given user is the owner of the workspace.
 * Workspace ownership is verified via workspace.ownerEmail === admin.email.
 */
export async function checkIsWorkspaceOwner(
  workspaceId: string,
  userId: string
): Promise<{ isOwner: boolean; workspaceName: string }> {
  const [workspace, admin] = await Promise.all([
    Workspace.findById(workspaceId).select("name ownerEmail").lean(),
    Admin.findById(userId).select("email workspaceId").lean(),
  ]);

  if (!workspace) {
    throw new NotFoundError("Workspace not found");
  }
  if (!admin || admin.workspaceId.toString() !== workspaceId) {
    throw new ForbiddenError("You do not belong to this workspace");
  }

  const ownerEmail = (workspace.ownerEmail || "").trim().toLowerCase();
  const adminEmail = (admin.email || "").trim().toLowerCase();

  // If ownerEmail is set on the workspace, strictly require a match.
  // For legacy workspaces missing ownerEmail, allow only if this admin belongs to the workspace.
  const isOwner = ownerEmail ? ownerEmail === adminEmail : true;

  return {
    isOwner,
    workspaceName: workspace.name || "Smart CRM",
  };
}

export async function assertWorkspaceOwner(
  workspaceId: string,
  userId: string
): Promise<{ workspaceName: string }> {
  const { isOwner, workspaceName } = await checkIsWorkspaceOwner(
    workspaceId,
    userId
  );
  if (!isOwner) {
    throw new ForbiddenError(
      "Only the workspace owner can modify notification settings"
    );
  }
  return { workspaceName };
}

/**
 * Reconciles already-queued PENDING notifications after settings change:
 * - Cancels pending alerts for any disabled (type, channel) pair
 * - Reschedules pending attendance absence alerts if delayMinutes changed
 * - Cancels pending fee/membership/appointment alerts whose timing was removed or overdue/expired disabled
 */
export async function reconcilePendingReminders(
  workspaceId: string,
  previous: PlainNotificationSettings,
  updated: PlainNotificationSettings
): Promise<{ cancelled: number; rescheduled: number }> {
  let cancelled = 0;
  let rescheduled = 0;

  const cancelBy = async (
    filter: Record<string, unknown>,
    reason: string
  ) => {
    const res = await Notification.updateMany(
      { workspaceId, status: NotificationStatus.PENDING, ...filter },
      {
        $set: {
          status: NotificationStatus.CANCELLED,
          lastError: reason,
        },
        $unset: { lockedAt: "" },
      }
    );
    cancelled += res.modifiedCount ?? 0;
  };

  // 1. Channel toggles per notification type
  const toggleChecks: Array<{
    type: NotificationType;
    prevWa: boolean;
    nextWa: boolean;
    prevEmail: boolean;
    nextEmail: boolean;
  }> = [
    {
      type: NotificationType.ATTENDANCE_ALERT,
      prevWa: previous.attendance.whatsappEnabled,
      nextWa: updated.attendance.whatsappEnabled,
      prevEmail: previous.attendance.emailEnabled,
      nextEmail: updated.attendance.emailEnabled,
    },
    {
      type: NotificationType.FEE_REMINDER,
      prevWa: previous.fees.whatsappEnabled,
      nextWa: updated.fees.whatsappEnabled,
      prevEmail: previous.fees.emailEnabled,
      nextEmail: updated.fees.emailEnabled,
    },
    {
      type: NotificationType.MEMBERSHIP_REMINDER,
      prevWa: previous.membership.whatsappEnabled,
      nextWa: updated.membership.whatsappEnabled,
      prevEmail: previous.membership.emailEnabled,
      nextEmail: updated.membership.emailEnabled,
    },
    {
      type: NotificationType.APPOINTMENT_REMINDER,
      prevWa: previous.appointments.whatsappEnabled,
      nextWa: updated.appointments.whatsappEnabled,
      prevEmail: previous.appointments.emailEnabled,
      nextEmail: updated.appointments.emailEnabled,
    },
  ];

  for (const check of toggleChecks) {
    if (!check.nextWa && check.prevWa) {
      await cancelBy(
        { type: check.type, channel: NotificationChannel.WHATSAPP },
        `Cancelled: WhatsApp disabled for ${check.type}`
      );
    }
    if (!check.nextEmail && check.prevEmail) {
      await cancelBy(
        { type: check.type, channel: NotificationChannel.EMAIL },
        `Cancelled: Email disabled for ${check.type}`
      );
    }
  }

  // 2. Reschedule pending attendance absence alerts if delayMinutes changed
  if (previous.attendance.delayMinutes !== updated.attendance.delayMinutes) {
    const pendingAbsence = await Notification.find({
      workspaceId,
      type: NotificationType.ATTENDANCE_ALERT,
      status: NotificationStatus.PENDING,
    }).select("_id createdAt");

    const delayMs = updated.attendance.delayMinutes * 60 * 1000;
    for (const item of pendingAbsence) {
      const baseTime = item.createdAt ? item.createdAt.getTime() : Date.now();
      const newScheduledFor = new Date(baseTime + delayMs);
      await Notification.updateOne(
        { _id: item._id, status: NotificationStatus.PENDING },
        { $set: { scheduledFor: newScheduledFor } }
      );
      rescheduled += 1;
    }
  }

  // 3. Fee reminders timing changes
  const activeFeeStages = new Set(
    updated.fees.daysBefore.map((d) => `before:${d}d`)
  );
  if (!updated.fees.overdueEnabled && previous.fees.overdueEnabled) {
    await cancelBy(
      { type: NotificationType.FEE_REMINDER, stageKey: "overdue" },
      "Cancelled: overdue fee reminders disabled"
    );
  }
  const removedFeeStages = previous.fees.daysBefore
    .map((d) => `before:${d}d`)
    .filter((k) => !activeFeeStages.has(k));
  if (removedFeeStages.length > 0) {
    await cancelBy(
      {
        type: NotificationType.FEE_REMINDER,
        stageKey: { $in: removedFeeStages },
      },
      "Cancelled: fee reminder timing removed"
    );
  }

  // 4. Membership reminders timing changes
  const activeMembershipStages = new Set(
    updated.membership.daysBefore.map((d) => `before:${d}d`)
  );
  if (
    !updated.membership.expiredEnabled &&
    previous.membership.expiredEnabled
  ) {
    await cancelBy(
      { type: NotificationType.MEMBERSHIP_REMINDER, stageKey: "expired" },
      "Cancelled: expired membership reminders disabled"
    );
  }
  const removedMembershipStages = previous.membership.daysBefore
    .map((d) => `before:${d}d`)
    .filter((k) => !activeMembershipStages.has(k));
  if (removedMembershipStages.length > 0) {
    await cancelBy(
      {
        type: NotificationType.MEMBERSHIP_REMINDER,
        stageKey: { $in: removedMembershipStages },
      },
      "Cancelled: membership reminder timing removed"
    );
  }

  // 5. Appointment reminders timing changes
  const activeApptStages = new Set(
    updated.appointments.hoursBefore.map((h) => `before:${h}h`)
  );
  const removedApptStages = previous.appointments.hoursBefore
    .map((h) => `before:${h}h`)
    .filter((k) => !activeApptStages.has(k));
  if (removedApptStages.length > 0) {
    await cancelBy(
      {
        type: NotificationType.APPOINTMENT_REMINDER,
        stageKey: { $in: removedApptStages },
      },
      "Cancelled: appointment reminder timing removed"
    );
  }

  return { cancelled, rescheduled };
}

export async function getNotificationSettingsResponse(
  workspaceId: string,
  userId: string
) {
  const [{ isOwner, workspaceName }, settings] = await Promise.all([
    checkIsWorkspaceOwner(workspaceId, userId),
    getEffectiveNotificationSettings(workspaceId),
  ]);

  return {
    settings: {
      attendance: settings.attendance,
      fees: settings.fees,
      membership: settings.membership,
      appointments: settings.appointments,
    },
    meta: {
      isOwner,
      organizationName: workspaceName,
      timezone: env.timezone,
      defaultCountryCode: env.defaultCountryCode,
      provider: (process.env.WHATSAPP_NOTIFICATION_PROVIDER || "mock").trim().toLowerCase(),
    },
  };
}

export async function updateNotificationSettingsForWorkspace(
  workspaceId: string,
  userId: string,
  patch: UpdateNotificationSettingsInput
) {
  const { workspaceName } = await assertWorkspaceOwner(workspaceId, userId);
  const previous = await getEffectiveNotificationSettings(workspaceId);

  const nextSettings: PlainNotificationSettings = {
    workspaceId,
    attendance: {
      whatsappEnabled:
        patch.attendance?.whatsappEnabled ?? previous.attendance.whatsappEnabled,
      emailEnabled:
        patch.attendance?.emailEnabled ?? previous.attendance.emailEnabled,
      delayMinutes:
        patch.attendance?.delayMinutes ?? previous.attendance.delayMinutes,
    },
    fees: {
      whatsappEnabled:
        patch.fees?.whatsappEnabled ?? previous.fees.whatsappEnabled,
      emailEnabled: patch.fees?.emailEnabled ?? previous.fees.emailEnabled,
      daysBefore: patch.fees?.daysBefore
        ? normalizeUniqueDesc(patch.fees.daysBefore)
        : previous.fees.daysBefore,
      overdueEnabled:
        patch.fees?.overdueEnabled ?? previous.fees.overdueEnabled,
    },
    membership: {
      whatsappEnabled:
        patch.membership?.whatsappEnabled ?? previous.membership.whatsappEnabled,
      emailEnabled:
        patch.membership?.emailEnabled ?? previous.membership.emailEnabled,
      daysBefore: patch.membership?.daysBefore
        ? normalizeUniqueDesc(patch.membership.daysBefore)
        : previous.membership.daysBefore,
      expiredEnabled:
        patch.membership?.expiredEnabled ?? previous.membership.expiredEnabled,
    },
    appointments: {
      whatsappEnabled:
        patch.appointments?.whatsappEnabled ??
        previous.appointments.whatsappEnabled,
      emailEnabled:
        patch.appointments?.emailEnabled ?? previous.appointments.emailEnabled,
      hoursBefore: patch.appointments?.hoursBefore
        ? normalizeUniqueDesc(patch.appointments.hoursBefore)
        : previous.appointments.hoursBefore,
    },
  };

  await NotificationSettings.findOneAndUpdate(
    { workspaceId },
    {
      $set: {
        attendance: nextSettings.attendance,
        fees: nextSettings.fees,
        membership: nextSettings.membership,
        appointments: nextSettings.appointments,
      },
    },
    { upsert: true, new: true }
  );

  const reconciled = await reconcilePendingReminders(
    workspaceId,
    previous,
    nextSettings
  );

  return {
    settings: {
      attendance: nextSettings.attendance,
      fees: nextSettings.fees,
      membership: nextSettings.membership,
      appointments: nextSettings.appointments,
    },
    reconciled,
    meta: {
      isOwner: true,
      organizationName: workspaceName,
      timezone: env.timezone,
      defaultCountryCode: env.defaultCountryCode,
      provider: (process.env.WHATSAPP_NOTIFICATION_PROVIDER || "mock").trim().toLowerCase(),
    },
  };
}
