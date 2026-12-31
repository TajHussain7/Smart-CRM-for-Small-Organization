import mongoose from "mongoose";
import { Member } from "./member.model";
import { Student } from "../../students/student.model";
import { getLatestFeeStatusMap } from "../../invoices/invoice.service";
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
  studentId: string;
  plan: MembershipPlan;
  classes?: string[];
  notes?: string;
}

interface UpdateMemberInput {
  plan?: MembershipPlan;
  classes?: string[];
  notes?: string;
}

interface GetMembersFilters {
  plan?: MembershipPlan;
  status?: MembershipStatus;
  search?: string;
  studentId?: string;
}

interface EligibleStudentsFilters {
  search?: string;
  grade?: string;
  section?: string;
  page?: number;
  limit?: number;
}

const STUDENT_POPULATE_FIELDS =
  "studentId name grade classLevel section guardianName guardianPhone guardianEmail feeStatus";

const resolveWorkspaceStudent = async (workspaceId: string, idOrCode: string) => {
  const trimmed = idOrCode.trim();
  const query = mongoose.isValidObjectId(trimmed)
    ? { workspaceId, $or: [{ _id: trimmed }, { studentId: trimmed }] }
    : { workspaceId, studentId: trimmed };
  return Student.findOne(query);
};

export const createMember = async (input: CreateMemberInput) => {
  const student = await resolveWorkspaceStudent(input.workspaceId, input.studentId);
  if (!student) {
    throw new NotFoundError(
      "Registered student not found. Only registered school students can become gym members."
    );
  }

  const existing = await Member.findOne({
    workspaceId: input.workspaceId,
    studentId: student._id,
  });
  if (existing) {
    throw new ConflictError("This student is already enrolled as a gym member.");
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

  let member;
  try {
    member = await Member.create({
      workspaceId: input.workspaceId,
      studentId: student._id,
      membershipId,
      name: student.name,
      phone: student.guardianPhone,
      email: student.guardianEmail?.toLowerCase(),
      plan: input.plan,
      startDate,
      expiryDate,
      classes: input.classes ?? [],
      notes: input.notes,
    });
  } catch (err: any) {
    if (err?.code === 11000) {
      if (err?.keyPattern?.studentId) {
        throw new ConflictError("This student is already enrolled as a gym member.");
      }
      if (err?.keyPattern?.phone) {
        throw new ConflictError(
          "Another gym membership already uses this guardian phone number."
        );
      }
      throw new ConflictError("Unable to create duplicate gym membership.");
    }
    throw err;
  }

  const populated = await Member.findById(member._id).populate(
    "studentId",
    STUDENT_POPULATE_FIELDS
  );

  return {
    ...(populated || member).toObject(),
    status: getMembershipStatus(member.expiryDate),
  };
};

export const getEligibleStudents = async (
  workspaceId: string,
  filters: EligibleStudentsFilters = {}
) => {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  const existingMemberStudentIds = await Member.distinct("studentId", {
    workspaceId,
    studentId: { $type: "objectId" },
  });

  const query: Record<string, unknown> = {
    workspaceId,
    _id: { $nin: existingMemberStudentIds },
  };

  if (filters.grade) query.grade = filters.grade;
  if (filters.section) query.section = filters.section;

  if (filters.search) {
    const safeSearch = escapeRegex(filters.search.trim());
    if (safeSearch) {
      query.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { studentId: { $regex: safeSearch, $options: "i" } },
        { guardianName: { $regex: safeSearch, $options: "i" } },
        { guardianPhone: { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  const [rawItems, total] = await Promise.all([
    Student.find(query)
      .select(STUDENT_POPULATE_FIELDS)
      .sort({ name: 1, studentId: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(query),
  ]);

  const feeStatusMap = await getLatestFeeStatusMap(
    workspaceId,
    rawItems.map((s) => s._id)
  );
  const items = rawItems.map((s) => ({
    ...s,
    feeStatus: feeStatusMap.get(String(s._id)) ?? s.feeStatus,
  }));

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
};

export const getMembers = async (
  workspaceId: string,
  filters: GetMembersFilters = {}
) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.plan) query.plan = filters.plan;
  if (filters.studentId && mongoose.isValidObjectId(filters.studentId)) {
    query.studentId = filters.studentId;
  }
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

  const members = await Member.find(query)
    .populate("studentId", STUDENT_POPULATE_FIELDS)
    .sort({ createdAt: -1 });

  const studentIds = members
    .map((m) => (m.studentId as any)?._id || m.studentId)
    .filter(Boolean);
  const feeStatusMap = await getLatestFeeStatusMap(workspaceId, studentIds);

  const mapped = members.map((member) => {
    const obj = member.toObject() as any;
    if (obj.studentId && typeof obj.studentId === "object" && obj.studentId._id) {
      const liveStatus = feeStatusMap.get(String(obj.studentId._id));
      if (liveStatus) {
        obj.studentId.feeStatus = liveStatus;
      }
    }
    return {
      ...obj,
      status: getMembershipStatus(member.expiryDate),
    };
  });

  if (filters.status) {
    return mapped.filter((m) => m.status === filters.status);
  }

  return mapped;
};

export const getMemberById = async (workspaceId: string, memberId: string) => {
  if (!mongoose.isValidObjectId(memberId)) {
    throw new NotFoundError("Member not found");
  }
  const member = await Member.findOne({ _id: memberId, workspaceId }).populate(
    "studentId",
    STUDENT_POPULATE_FIELDS
  );
  if (!member) {
    throw new NotFoundError("Member not found");
  }
  const obj = member.toObject() as any;
  if (obj.studentId && typeof obj.studentId === "object" && obj.studentId._id) {
    const feeStatusMap = await getLatestFeeStatusMap(workspaceId, [obj.studentId._id]);
    const liveStatus = feeStatusMap.get(String(obj.studentId._id));
    if (liveStatus) {
      obj.studentId.feeStatus = liveStatus;
    }
  }
  return {
    ...obj,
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

  const member = await Member.findOneAndUpdate(
    { _id: memberId, workspaceId },
    updates,
    { new: true, runValidators: true }
  ).populate("studentId", STUDENT_POPULATE_FIELDS);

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
