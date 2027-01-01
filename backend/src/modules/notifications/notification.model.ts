import mongoose, { Schema, Document, Types } from "mongoose";
import { NotificationType } from "../../common/constants/notificationType";
import { NotificationChannel } from "../../common/constants/notificationChannel";
import { NotificationStatus } from "../../common/constants/notificationStatus";

export type NotificationSourceType =
  | "attendance"
  | "invoice"
  | "member"
  | "barber_booking"
  | "school_appointment"
  | "gym_session"
  | "subscription";

export interface INotification extends Document {
  workspaceId: Types.ObjectId;
  module: "school" | "gym" | "barber";
  eventId: string; // unique key for idempotency per reminder and channel
  type: NotificationType;
  recipient: string; // name of person
  contact: string; // normalized phone or email
  message: string;
  channel: NotificationChannel;
  status: NotificationStatus;
  read: boolean;
  retryCount: number;
  scheduledFor?: Date;
  sentAt?: Date;
  lockedAt?: Date;
  lastError?: string;
  templateName?: string;
  templateParams?: string[];
  subject?: string;
  htmlBody?: string;
  sourceType?: NotificationSourceType;
  sourceId?: Types.ObjectId;
  stageKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    workspaceId: {
      type: Schema.Types.ObjectId,
      ref: "Workspace",
      required: true,
    },
    module: {
      type: String,
      enum: ["school", "gym", "barber"],
      required: true,
    },
    eventId: { type: String, required: true },
    type: {
      type: String,
      enum: Object.values(NotificationType),
      required: true,
    },
    recipient: { type: String, required: true, trim: true },
    contact: { type: String, required: true, trim: true },
    message: { type: String, required: true },
    channel: {
      type: String,
      enum: Object.values(NotificationChannel),
      default: NotificationChannel.WHATSAPP,
    },
    status: {
      type: String,
      enum: Object.values(NotificationStatus),
      default: NotificationStatus.PENDING,
    },
    read: { type: Boolean, default: false },
    retryCount: { type: Number, default: 0 },
    scheduledFor: { type: Date, default: Date.now },
    sentAt: { type: Date },
    lockedAt: { type: Date },
    lastError: { type: String },
    templateName: { type: String },
    templateParams: { type: [String], default: undefined },
    subject: { type: String },
    htmlBody: { type: String },
    sourceType: {
      type: String,
      enum: [
        "attendance",
        "invoice",
        "member",
        "barber_booking",
        "school_appointment",
        "gym_session",
        "subscription",
      ],
    },
    sourceId: { type: Schema.Types.ObjectId },
    stageKey: { type: String },
  },
  { timestamps: true }
);

notificationSchema.index({ workspaceId: 1, eventId: 1 }, { unique: true });
notificationSchema.index({ status: 1, scheduledFor: 1, retryCount: 1 });
notificationSchema.index({ status: 1, lockedAt: 1 });
notificationSchema.index({ workspaceId: 1, sourceType: 1, sourceId: 1, status: 1 });
notificationSchema.index({ workspaceId: 1, status: 1 });
notificationSchema.index({ workspaceId: 1, module: 1 });
notificationSchema.index({ workspaceId: 1, read: 1 });

export const Notification = mongoose.model<INotification>(
  "Notification",
  notificationSchema
);

