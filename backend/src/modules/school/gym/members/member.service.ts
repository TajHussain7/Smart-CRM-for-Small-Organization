import mongoose from "mongoose";
import { Member } from "./member.model";
import { Workspace } from "../../../workspaces/workspace.model";
import {
  getEffectiveNotificationSettings,
  isChannelEnabled,
} from "../../../notifications/notificationSettings.model";
import {
  enqueueNotification,
  cancelPendingNotifications,
} from "../../../notifications/notificationQueue.service";
import { buildMembershipRenewedTemplate } from "../../../notifications/whatsappTemplates";
import { buildNotificationEmail } from "../../../email/templates/notification.template";
import { formatDateDisplay } from "../../../../common/utils/timezone";
import {
  MembershipPlan,
  PLAN_DURATION_DAYS,
} from "../../../../common/constants/membershipPlan";
import {
  MembershipStatus,
  getMembershipStatus,
} from "../../../../common/constants/membershipStatus";
import { NotificationType } from "../../../../common/constants/notificationType";
import { NotificationChannel } from "../../../../common/constants/notificationChannel";
import { generateUniqueMembershipId } from "../../../../common/utils/membershipId";
import { escapeRegex } from "../../../../common/utils/escapeRegex";
import { ConflictError, NotFoundError } from "../../../../common/errors";

interface CreateMemberInput {
  workspaceId: string;
  name: string;
  phone: string;
  email?: string;
  plan: MembershipPlan;
  classes?: string[];
  notes?: string;
}

interface UpdateMemberInput {
  name?: string;
  phone?: string;
  email?: string;
  plan?: MembershipPlan;
  classes?: string[];
  notes?: string;
}

interface GetMembersFilters {
  plan?: MembershipPlan;
  status?: MembershipStatus;
  search?: string;
}

export const createMember = async (input: CreateMemberInput) => {
  const existing = await Member.findOne({
    workspaceId: input.workspaceId,
    phone: input.phone,
  });
  if (existing) {
    throw new ConflictError("A member with this phone number already exists");
  }

  const membershipId = await generateUniqueMembershipId(
    input.workspaceId,
    Member
  );

  const startDate = new Date();
  const durationDays = PLAN_DURATION_DAYS[input.plan];
  const expiryDate = new Date(
    startDate.getTime() + durationDays * 24 * 60 * 60 * 1000
  );

  const member = await Member.create({
    workspaceId: input.workspaceId,
    membershipId,
    name: input.name,
    phone: input.phone,
    email: input.email?.toLowerCase(),
    plan: input.plan,
    startDate,
    expiryDate,
    classes: input.classes ?? [],
    notes: input.notes,
  });

  return {
    ...member.toObject(),
    status: getMembershipStatus(member.expiryDate),
  };
};

export const getMembers = async (
  workspaceId: string,
  filters: GetMembersFilters = {}
) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.plan) query.plan = filters.plan;
  if (filters.search) {
    const safeSearch = escapeRegex(filters.search.trim());
    if (safeSearch) {
      query.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { phone: { $regex: safeSearch, $options: "i" } },
        { membershipId: { $regex: safeSearch, $options: "i" } },
        { email: { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  const members = await Member.find(query).sort({ createdAt: -1 });

  const mapped = members.map((member) => ({
    ...member.toObject(),
    status: getMembershipStatus(member.expiryDate),
  }));

  if (filters.status) {
    return mapped.filter((m) => m.status === filters.status);
  }

  return mapped;
};

export const getMemberById = async (workspaceId: string, memberId: string) => {
  if (!mongoose.isValidObjectId(memberId)) {
    throw new NotFoundError("Member not found");
  }
  const member = await Member.findOne({ _id: memberId, workspaceId });
  if (!member) {
    throw new NotFoundError("Member not found");
  }
  return {
    ...member.toObject(),
    status: getMembershipStatus(member.expiryDate),
  };
};

export const updateMember = async (
  workspaceId: string,
  memberId: string,
  updates: UpdateMemberInput
) => {
  if (!mongoose.isValidObjectId(memberId)) {
    throw new NotFoundError("Member not found");
  }
  if (updates.phone) {
    const existing = await Member.findOne({
      workspaceId,
      phone: updates.phone,
      _id: { $ne: memberId },
    });
    if (existing) {
      throw new ConflictError("A member with this phone number already exists");
    }
  }

  const cleanUpdates: UpdateMemberInput = { ...updates };
  if (cleanUpdates.email) {
    cleanUpdates.email = cleanUpdates.email.toLowerCase();
  }

  const member = await Member.findOneAndUpdate(
    { _id: memberId, workspaceId },
    cleanUpdates,
    { new: true, runValidators: true }
  );

  if (!member) {
    throw new NotFoundError("Member not found");
  }

  return {
    ...member.toObject(),
    status: getMembershipStatus(member.expiryDate),
  };
};

export const renewMembership = async (
  workspaceId: string,
  memberId: string,
  plan: MembershipPlan
) => {
  if (!mongoose.isValidObjectId(memberId)) {
    throw new NotFoundError("Member not found");
  }
  const member = await Member.findOne({ _id: memberId, workspaceId });
  if (!member) {
    throw new NotFoundError("Member not found");
  }

  const now = new Date();
  const baseDate = member.expiryDate > now ? member.expiryDate : now;
  const durationDays = PLAN_DURATION_DAYS[plan];
  const newExpiryDate = new Date(
    baseDate.getTime() + durationDays * 24 * 60 * 60 * 1000
  );

  member.plan = plan;
  member.expiryDate = newExpiryDate;
  await member.save();

  // Cancel any pending expiry / expired reminders for this member
  await cancelPendingNotifications(
    workspaceId,
    "member",
    member._id,
    "Cancelled: membership renewed"
  );

  const [settings, workspace] = await Promise.all([
    getEffectiveNotificationSettings(workspaceId),
    Workspace.findById(workspaceId).select("name").lean(),
  ]);
  const organizationName = workspace?.name || "Smart CRM";
  const expiryDisplay = formatDateDisplay(newExpiryDate);
  const tpl = buildMembershipRenewedTemplate({
    organizationName,
    memberName: member.name,
    plan,
    expiryDate: expiryDisplay,
  });

  if (
    isChannelEnabled(
      settings,
      NotificationType.MEMBERSHIP_REMINDER,
      NotificationChannel.WHATSAPP
    ) &&
    member.phone
  ) {
    await enqueueNotification({
      workspaceId,
      module: "gym",
      eventId: `renew:${member._id.toString()}:${newExpiryDate.getTime()}:${NotificationChannel.WHATSAPP}`,
      type: NotificationType.MEMBERSHIP_REMINDER,
      recipient: member.name,
      contact: member.phone,
      message: tpl.message,
      channel: NotificationChannel.WHATSAPP,
      scheduledFor: now,
      templateName: tpl.templateName,
      templateParams: tpl.templateParams,
      sourceType: "member",
      sourceId: member._id,
      stageKey: "renewed",
    });
  }

  if (
    isChannelEnabled(
      settings,
      NotificationType.MEMBERSHIP_REMINDER,
      NotificationChannel.EMAIL
    ) &&
    member.email
  ) {
    const emailContent = buildNotificationEmail({
      organizationName,
      title: "Membership Renewed",
      recipientName: member.name,
      message: tpl.message,
    });
    await enqueueNotification({
      workspaceId,
      module: "gym",
      eventId: `renew:${member._id.toString()}:${newExpiryDate.getTime()}:${NotificationChannel.EMAIL}`,
      type: NotificationType.MEMBERSHIP_REMINDER,
      recipient: member.name,
      contact: member.email,
      message: tpl.message,
      subject: emailContent.subject,
      htmlBody: emailContent.html,
      channel: NotificationChannel.EMAIL,
      scheduledFor: now,
      sourceType: "member",
      sourceId: member._id,
      stageKey: "renewed",
    });
  }

  return {
    ...member.toObject(),
    status: getMembershipStatus(member.expiryDate),
  };
};
