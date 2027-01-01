import mongoose, { Schema, Document, Types } from "mongoose";
import { NotificationType } from "../../common/constants/notificationType";
import { NotificationChannel } from "../../common/constants/notificationChannel";

export interface IAttendanceNotificationSettings {
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  delayMinutes: number; // default 5
}

export interface IFeeNotificationSettings {
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  daysBefore: number[]; // default [3, 1]
  overdueEnabled: boolean; // default true
}

export interface IMembershipNotificationSettings {
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  daysBefore: number[]; // default [7, 1]
  expiredEnabled: boolean; // default true
}

export interface IAppointmentNotificationSettings {
  whatsappEnabled: boolean;
  emailEnabled: boolean;
  hoursBefore: number[]; // default [24, 2]
}

export interface INotificationSettings extends Document {
  workspaceId: Types.ObjectId;
  attendance: IAttendanceNotificationSettings;
  fees: IFeeNotificationSettings;
  membership: IMembershipNotificationSettings;
  appointments: IAppointmentNotificationSettings;
  createdAt: Date;
  updatedAt: Date;
}

export type PlainNotificationSettings = {
  workspaceId?: string;
  attendance: IAttendanceNotificationSettings;
  fees: IFeeNotificationSettings;
  membership: IMembershipNotificationSettings;
  appointments: IAppointmentNotificationSettings;
};

export const DEFAULT_NOTIFICATION_SETTINGS: Omit<PlainNotificationSettings, "workspaceId"> = {
  attendance: {
    whatsappEnabled: true,
    emailEnabled: true,
    delayMinutes: 5,
  },
  fees: {
    whatsappEnabled: true,
    emailEnabled: true,
    daysBefore: [3, 1],
    overdueEnabled: true,
  },
  membership: {
    whatsappEnabled: true,
    emailEnabled: true,
    daysBefore: [7, 1],
    expiredEnabled: true,
  },
  appointments: {
    whatsappEnabled: true,
    emailEnabled: true,
    hoursBefore: [24, 2],
  },
};

const notificationSettingsSchema = new Schema<INotificationSettings>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
      unique: true,
    },
    attendance: {
      whatsappEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: true },
      delayMinutes: { type: Number, default: 5, min: 0, max: 1440 },
    },
    fees: {
      whatsappEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: true },
      daysBefore: { type: [Number], default: [3, 1] },
      overdueEnabled: { type: Boolean, default: true },
    },
    membership: {
      whatsappEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: true },
      daysBefore: { type: [Number], default: [7, 1] },
      expiredEnabled: { type: Boolean, default: true },
    },
    appointments: {
      whatsappEnabled: { type: Boolean, default: true },
      emailEnabled: { type: Boolean, default: true },
      hoursBefore: { type: [Number], default: [24, 2] },
    },
  },
  { timestamps: true }
);

export const NotificationSettings = mongoose.model<INotificationSettings>(
  "NotificationSettings",
  notificationSettingsSchema
);

export type NotificationCategoryKey = "attendance" | "fees" | "membership" | "appointments";

export function getCategoryForNotificationType(
  type: Exclude<NotificationType, NotificationType.SUBSCRIPTION_REMINDER>
): NotificationCategoryKey {
  switch (type) {
    case NotificationType.ATTENDANCE_ALERT:
      return "attendance";
    case NotificationType.FEE_REMINDER:
      return "fees";
    case NotificationType.MEMBERSHIP_REMINDER:
      return "membership";
    case NotificationType.APPOINTMENT_REMINDER:
      return "appointments";
  }
}

export function isChannelEnabled(
  settings: PlainNotificationSettings,
  type: NotificationType,
  channel: NotificationChannel
): boolean {
  // Sent by the platform to the owner about their own plan, so there is no switch for it.
  if (type === NotificationType.SUBSCRIPTION_REMINDER) return channel !== NotificationChannel.SMS;
  const category = getCategoryForNotificationType(type);
  const section = settings[category];
  if (channel === NotificationChannel.WHATSAPP) {
    return section.whatsappEnabled;
  }
  if (channel === NotificationChannel.EMAIL) {
    return section.emailEnabled;
  }
  return false;
}

/**
 * Loads a workspace's notification settings or returns safe defaults
 * without failing when the settings document hasn't been created yet.
 */
export async function getEffectiveNotificationSettings(
  workspaceId: string | Types.ObjectId
): Promise<PlainNotificationSettings> {
  const doc = await NotificationSettings.findOne({ workspaceId }).lean();
  if (!doc) {
    return {
      workspaceId: workspaceId.toString(),
      attendance: { ...DEFAULT_NOTIFICATION_SETTINGS.attendance },
      fees: {
        ...DEFAULT_NOTIFICATION_SETTINGS.fees,
        daysBefore: [...DEFAULT_NOTIFICATION_SETTINGS.fees.daysBefore],
      },
      membership: {
        ...DEFAULT_NOTIFICATION_SETTINGS.membership,
        daysBefore: [...DEFAULT_NOTIFICATION_SETTINGS.membership.daysBefore],
      },
      appointments: {
        ...DEFAULT_NOTIFICATION_SETTINGS.appointments,
        hoursBefore: [...DEFAULT_NOTIFICATION_SETTINGS.appointments.hoursBefore],
      },
    };
  }

  return {
    workspaceId: workspaceId.toString(),
    attendance: {
      whatsappEnabled: doc.attendance?.whatsappEnabled ?? true,
      emailEnabled: doc.attendance?.emailEnabled ?? true,
      delayMinutes: doc.attendance?.delayMinutes ?? 5,
    },
    fees: {
      whatsappEnabled: doc.fees?.whatsappEnabled ?? true,
      emailEnabled: doc.fees?.emailEnabled ?? true,
      daysBefore: Array.isArray(doc.fees?.daysBefore)
        ? [...doc.fees.daysBefore]
        : [...DEFAULT_NOTIFICATION_SETTINGS.fees.daysBefore],
      overdueEnabled: doc.fees?.overdueEnabled ?? true,
    },
    membership: {
      whatsappEnabled: doc.membership?.whatsappEnabled ?? true,
      emailEnabled: doc.membership?.emailEnabled ?? true,
      daysBefore: Array.isArray(doc.membership?.daysBefore)
        ? [...doc.membership.daysBefore]
        : [...DEFAULT_NOTIFICATION_SETTINGS.membership.daysBefore],
      expiredEnabled: doc.membership?.expiredEnabled ?? true,
    },
    appointments: {
      whatsappEnabled: doc.appointments?.whatsappEnabled ?? true,
      emailEnabled: doc.appointments?.emailEnabled ?? true,
      hoursBefore: Array.isArray(doc.appointments?.hoursBefore)
        ? [...doc.appointments.hoursBefore]
        : [...DEFAULT_NOTIFICATION_SETTINGS.appointments.hoursBefore],
    },
  };
}
