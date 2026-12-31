import mongoose from "mongoose";
import { Student } from "./student.model";
import { Teacher } from "../teachers/teacher.model";
import { Member } from "../gym/members/member.model";
import { createMember } from "../gym/members/member.service";
import { getLatestFeeStatusMap } from "../invoices/invoice.service";
import { ClassLevel } from "../../../common/constants/classLevel";
import { Section } from "../../../common/constants/section";
import { MembershipPlan } from "../../../common/constants/membershipPlan";
import { getMembershipStatus } from "../../../common/constants/membershipStatus";
import { ConflictError, NotFoundError } from "../../../common/errors";
import { escapeRegex } from "../../../common/utils/escapeRegex";
import { nextStudentCode } from "../../../common/utils/studentCode";

interface CreateStudentInput {
  workspaceId: string;
  studentId?: string;
  name: string;
  grade: string;
  classLevel: ClassLevel;
  section: Section;
  guardianName: string;
  guardianPhone: string;
  guardianEmail?: string;
  monthlyFee: number;
  feeStatus?: "Paid" | "Pending" | "Overdue";
  admissionDate?: Date;
  assignedTeacherId?: string;
  notes?: string;
  gymMembership?: {
    enabled: boolean;
    plan?: MembershipPlan;
    notes?: string;
  };
}

interface UpdateStudentInput {
  name?: string;
  grade?: string;
  classLevel?: ClassLevel;
  section?: Section;
  guardianName?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  monthlyFee?: number;
  feeStatus?: "Paid" | "Pending" | "Overdue";
  assignedTeacherId?: string;
  notes?: string;
}

interface GetStudentsFilters {
  grade?: string;
  classLevel?: ClassLevel;
  section?: Section;
  feeStatus?: "Paid" | "Pending" | "Overdue";
  search?: string;
}

interface SearchStudentsFilters extends GetStudentsFilters {
  page?: number;
  limit?: number;
  excludeGymMembers?: boolean;
  gymMembersOnly?: boolean;
}

const generateUniqueStudentId = async (workspaceId: string): Promise<string> => {
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = await nextStudentCode(workspaceId);
    const exists = await Student.exists({ workspaceId, studentId: candidate });
    if (!exists) return candidate;
  }
  return `STD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

const attachGymMembershipIfRequested = async (
  student: mongoose.Document & { _id: mongoose.Types.ObjectId; toObject: () => Record<string, unknown> },
  workspaceId: string,
  gymMembership?: CreateStudentInput["gymMembership"]
) => {
  if (!gymMembership?.enabled) {
    return student;
  }

  try {
    const member = await createMember({
      workspaceId,
      studentId: student._id.toString(),
      plan: gymMembership.plan || MembershipPlan.STANDARD,
      notes: gymMembership.notes || "Enrolled during student registration",
    });

    return {
      ...student.toObject(),
      isGymMember: true,
      gymMembership: member,
    };
  } catch (err) {
    await Student.deleteOne({ _id: student._id, workspaceId }).catch(() => undefined);
    throw err;
  }
};

export const createStudent = async (input: CreateStudentInput) => {
  const { gymMembership, ...studentData } = input;
  const providedStudentId = studentData.studentId?.trim();

  if (providedStudentId) {
    const existing = await Student.findOne({
      workspaceId: studentData.workspaceId,
      studentId: providedStudentId,
    });
    if (existing) {
      throw new ConflictError("A student with this Student ID already exists in this workspace");
    }
  }

  if (studentData.assignedTeacherId) {
    const teacher = await Teacher.findOne({
      _id: studentData.assignedTeacherId,
      workspaceId: studentData.workspaceId,
    });
    if (!teacher) {
      throw new NotFoundError("Assigned teacher not found");
    }
  }

  if (providedStudentId) {
    const created = await Student.create({
      ...studentData,
      studentId: providedStudentId,
      guardianEmail: studentData.guardianEmail?.toLowerCase(),
    });
    return attachGymMembershipIfRequested(created, studentData.workspaceId, gymMembership);
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const studentId = await generateUniqueStudentId(studentData.workspaceId);
    try {
      const created = await Student.create({
        ...studentData,
        studentId,
        guardianEmail: studentData.guardianEmail?.toLowerCase(),
      });
      return attachGymMembershipIfRequested(created, studentData.workspaceId, gymMembership);
    } catch (err: any) {
      if (err?.code === 11000 && attempt < 4) continue;
      throw err;
    }
  }

  throw new ConflictError("Unable to generate a unique Student ID. Please try again.");
};

const buildStudentQuery = (workspaceId: string, filters: GetStudentsFilters = {}) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.grade) query.grade = filters.grade;
  if (filters.classLevel) query.classLevel = filters.classLevel;
  if (filters.section) query.section = filters.section;
  if (filters.feeStatus) query.feeStatus = filters.feeStatus;

  if (filters.search) {
    const safeSearch = escapeRegex(filters.search.trim());
    if (safeSearch) {
      query.$or = [
        { name: { $regex: safeSearch, $options: "i" } },
        { studentId: { $regex: safeSearch, $options: "i" } },
        { guardianName: { $regex: safeSearch, $options: "i" } },
        { guardianPhone: { $regex: safeSearch, $options: "i" } },
        { guardianEmail: { $regex: safeSearch, $options: "i" } },
      ];
    }
  }

  return query;
};

export const getStudents = async (
  workspaceId: string,
  filters: GetStudentsFilters = {}
) => {
  const query = buildStudentQuery(workspaceId, filters);
  return Student.find(query)
    .populate("assignedTeacherId", "name email subject")
    .sort({ createdAt: -1 });
};

export const searchStudents = async (
  workspaceId: string,
  filters: SearchStudentsFilters = {}
) => {
  const page = Math.max(1, Number(filters.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(filters.limit) || 20));
  const skip = (page - 1) * limit;

  const query = buildStudentQuery(workspaceId, filters);

  if (filters.excludeGymMembers || filters.gymMembersOnly) {
    const existingMemberStudentIds = await Member.distinct("studentId", {
      workspaceId,
      studentId: { $type: "objectId" },
    });
    if (filters.excludeGymMembers) {
      query._id = { $nin: existingMemberStudentIds };
    } else if (filters.gymMembersOnly) {
      query._id = { $in: existingMemberStudentIds };
    }
  }

  const [students, total] = await Promise.all([
    Student.find(query)
      .select("studentId name grade classLevel section guardianName guardianPhone guardianEmail feeStatus monthlyFee admissionDate")
      .sort({ name: 1, studentId: 1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Student.countDocuments(query),
  ]);

  const studentIds = students.map((s) => s._id);
  const [memberships, feeStatusMap] = await Promise.all([
    studentIds.length
      ? Member.find({ workspaceId, studentId: { $in: studentIds } })
          .select("studentId membershipId plan expiryDate")
          .lean()
      : [],
    getLatestFeeStatusMap(workspaceId, studentIds),
  ]);
  const memberByStudent = new Map(
    memberships.map((m) => [
      String(m.studentId),
      {
        _id: m._id,
        membershipId: m.membershipId,
        plan: m.plan,
        expiryDate: m.expiryDate,
        status: getMembershipStatus(m.expiryDate),
      },
    ])
  );

  const items = students.map((s) => {
    const gymMembership = memberByStudent.get(String(s._id)) || null;
    return {
      ...s,
      feeStatus: feeStatusMap.get(String(s._id)) ?? s.feeStatus,
      isGymMember: Boolean(gymMembership),
      gymMembership,
    };
  });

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

export const getStudentById = async (workspaceId: string, idOrStudentId: string) => {
  const isObjectId = mongoose.Types.ObjectId.isValid(idOrStudentId);
  const query = isObjectId
    ? {
        workspaceId,
        $or: [{ _id: idOrStudentId }, { studentId: idOrStudentId }],
      }
    : { workspaceId, studentId: idOrStudentId };

  const student = await Student.findOne(query).populate(
    "assignedTeacherId",
    "name email subject"
  );

  if (!student) {
    throw new NotFoundError("Student not found");
  }
  return student;
};

export const updateStudent = async (
  workspaceId: string,
  id: string,
  updates: UpdateStudentInput
) => {
  if (updates.assignedTeacherId) {
    const teacher = await Teacher.findOne({
      _id: updates.assignedTeacherId,
      workspaceId,
    });
    if (!teacher) {
      throw new NotFoundError("Assigned teacher not found");
    }
  }

  if (updates.guardianEmail) {
    updates.guardianEmail = updates.guardianEmail.toLowerCase();
  }

  const isObjectId = mongoose.Types.ObjectId.isValid(id);
  const query = isObjectId
    ? { workspaceId, $or: [{ _id: id }, { studentId: id }] }
    : { workspaceId, studentId: id };

  const student = await Student.findOneAndUpdate(
    query,
    updates,
    { new: true, runValidators: true }
  ).populate("assignedTeacherId", "name email subject");

  if (!student) {
    throw new NotFoundError("Student not found");
  }
  return student;
};

export const deleteStudent = async (workspaceId: string, id: string) => {
  const isObjectId = mongoose.Types.ObjectId.isValid(id);
  const query = isObjectId
    ? { workspaceId, $or: [{ _id: id }, { studentId: id }] }
    : { workspaceId, studentId: id };

  const student = await Student.findOneAndDelete(query);
  if (!student) {
    throw new NotFoundError("Student not found");
  }
  return student;
};
