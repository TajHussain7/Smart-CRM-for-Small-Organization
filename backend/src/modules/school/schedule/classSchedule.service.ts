import { ClassSchedule } from "./classSchedule.model";
import { Teacher } from "../teachers/teacher.model";
import { DayOfWeek } from "../../../common/constants/dayOfWeek";
import { ClassLevel } from "../../../common/constants/classLevel";
import { Section } from "../../../common/constants/section";
import { NotFoundError, ConflictError } from "../../../common/errors";

interface CreateScheduleInput {
  workspaceId: string;
  classLevel: ClassLevel;
  section: Section;
  subject: string;
  teacherId: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

const timeRangesOverlap = (startA: string, endA: string, startB: string, endB: string): boolean => {
  return startA < endB && startB < endA;
};

// When a class is being edited, exceptId keeps it from clashing with itself.
const assertCanSchedule = async (input: CreateScheduleInput, exceptId?: string) => {
  const others = exceptId ? { _id: { $ne: exceptId } } : {};
  const teacher = await Teacher.findOne({ _id: input.teacherId, workspaceId: input.workspaceId });
  if (!teacher) {
    throw new NotFoundError("Teacher not found");
  }

  const teacherConflicts = await ClassSchedule.find({
    ...others,
    workspaceId: input.workspaceId,
    teacherId: input.teacherId,
    dayOfWeek: input.dayOfWeek,
  });

  const hasTeacherConflict = teacherConflicts.some((existing) =>
    timeRangesOverlap(input.startTime, input.endTime, existing.startTime, existing.endTime)
  );

  if (hasTeacherConflict) {
    throw new ConflictError("Teacher already has a class scheduled at this time");
  }

  const classConflicts = await ClassSchedule.find({
    ...others,
    workspaceId: input.workspaceId,
    classLevel: input.classLevel,
    section: input.section,
    dayOfWeek: input.dayOfWeek,
  });

  const hasClassConflict = classConflicts.some((existing) =>
    timeRangesOverlap(input.startTime, input.endTime, existing.startTime, existing.endTime)
  );

  if (hasClassConflict) {
    throw new ConflictError("This class already has a subject scheduled at this time");
  }
};

export const createSchedule = async (input: CreateScheduleInput) => {
  await assertCanSchedule(input);
  return ClassSchedule.create(input);
};

export const updateSchedule = async (id: string, input: CreateScheduleInput) => {
  const { workspaceId, classLevel, section, subject, teacherId, dayOfWeek, startTime, endTime } = input;
  if (!(await ClassSchedule.exists({ _id: id, workspaceId }))) {
    throw new NotFoundError("Scheduled class not found");
  }
  await assertCanSchedule(input, id);

  const schedule = await ClassSchedule.findOneAndUpdate(
    { _id: id, workspaceId },
    { $set: { classLevel, section, subject, teacherId, dayOfWeek, startTime, endTime } },
    { returnDocument: "after", runValidators: true }
  );
  if (!schedule) throw new NotFoundError("Scheduled class not found");
  return schedule;
};

export const deleteSchedule = async (workspaceId: string, id: string) => {
  const schedule = await ClassSchedule.findOneAndDelete({ _id: id, workspaceId });
  if (!schedule) throw new NotFoundError("Scheduled class not found");
  return schedule;
};

export const getSchedule = async (workspaceId: string) => {
  return ClassSchedule.find({ workspaceId })
    .populate("teacherId", "name email")
    .sort({ dayOfWeek: 1, startTime: 1 });
};

export const getScheduleByClass = async (
  workspaceId: string,
  classLevel: ClassLevel,
  section: Section
) => {
  return ClassSchedule.find({ workspaceId, classLevel, section })
    .populate("teacherId", "name email")
    .sort({ dayOfWeek: 1, startTime: 1 });
};