import mongoose from "mongoose";
import { Student } from "./student.model";
import { Teacher } from "../teachers/teacher.model";
import { ClassLevel } from "../../../common/constants/classLevel";
import { Section } from "../../../common/constants/section";
import { ConflictError, NotFoundError } from "../../../common/errors";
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

const generateUniqueStudentId = async (workspaceId: string): Promise<string> => {
  for (let attempt = 0; attempt < 25; attempt++) {
    const candidate = await nextStudentCode(workspaceId);
    const exists = await Student.exists({ workspaceId, studentId: candidate });
    if (!exists) return candidate;
  }
  return `STD-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

export const createStudent = async (input: CreateStudentInput) => {
  const providedStudentId = input.studentId?.trim();

  if (providedStudentId) {
    const existing = await Student.findOne({
      workspaceId: input.workspaceId,
      studentId: providedStudentId,
    });
    if (existing) {
      throw new ConflictError("A student with this Student ID already exists in this workspace");
    }
  }

  if (input.assignedTeacherId) {
    const teacher = await Teacher.findOne({
      _id: input.assignedTeacherId,
      workspaceId: input.workspaceId,
    });
    if (!teacher) {
      throw new NotFoundError("Assigned teacher not found");
    }
  }

  if (providedStudentId) {
    return Student.create({
      ...input,
      studentId: providedStudentId,
      guardianEmail: input.guardianEmail?.toLowerCase(),
    });
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const studentId = await generateUniqueStudentId(input.workspaceId);
    try {
      return await Student.create({
        ...input,
        studentId,
        guardianEmail: input.guardianEmail?.toLowerCase(),
      });
    } catch (err: any) {
      if (err?.code === 11000 && attempt < 4) continue;
      throw err;
    }
  }

  throw new ConflictError("Unable to generate a unique Student ID. Please try again.");
};

export const getStudents = async (
  workspaceId: string,
  filters: GetStudentsFilters = {}
) => {
  const query: Record<string, unknown> = { workspaceId };
  if (filters.grade) query.grade = filters.grade;
  if (filters.classLevel) query.classLevel = filters.classLevel;
  if (filters.section) query.section = filters.section;
  if (filters.feeStatus) query.feeStatus = filters.feeStatus;

  if (filters.search) {
    query.$or = [
      { name: { $regex: filters.search, $options: "i" } },
      { studentId: { $regex: filters.search, $options: "i" } },
      { guardianName: { $regex: filters.search, $options: "i" } },
      { guardianPhone: { $regex: filters.search, $options: "i" } },
    ];
  }

  return Student.find(query)
    .populate("assignedTeacherId", "name email subject")
    .sort({ createdAt: -1 });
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
