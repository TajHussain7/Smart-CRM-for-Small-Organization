import { customKinshipNote, kinshipNote } from './student-notes';
import { tuitionFor } from './tuition';
import { createStudent, studentClassLevel, type GymPlan } from '@/api/students';
import { addStudent } from './students-store';

export type Admission = {
  name: string;
  grade: string;
  section: string;
  guardian: string;
  phone: string;
  email: string;
  kinship: boolean;
  customFee?: string;
  enrollGym?: boolean;
  gymPlan?: GymPlan;
};

export async function admitStudent(input: Admission) {
  const name = input.name.trim();
  const guardianName = input.guardian.trim();
  const guardianPhone = input.phone.trim();
  const guardianEmail = input.email.trim();
  const fee = tuitionFor(input.grade, input.kinship);
  const { grade, section } = input;

  if (name.length < 2 || guardianName.length < 2) {
    throw new Error('Student and guardian names must contain at least 2 characters.');
  }
  if (!grade) throw new Error('Select a class.');
  if (section !== 'A' && section !== 'B') throw new Error('Select a section.');
  if (guardianPhone.length < 10) {
    throw new Error('Enter a guardian phone number with at least 10 characters.');
  }
  if (guardianEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail)) {
    throw new Error('Enter a valid guardian email.');
  }
  if (!fee) throw new Error('Select a supported class.');

  const amount = input.customFee?.trim() ?? String(fee.monthlyFee);
  const monthlyFee = Number(amount);
  if (!/^(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(amount) || !Number.isFinite(monthlyFee)) {
    throw new Error('Enter a monthly fee of zero or more.');
  }

  const record = await createStudent({
    name,
    grade,
    classLevel: studentClassLevel(grade),
    section,
    guardianName,
    guardianPhone,
    ...(guardianEmail ? { guardianEmail } : {}),
    monthlyFee,
    ...(input.kinship
      ? { notes: monthlyFee === fee.monthlyFee ? kinshipNote : customKinshipNote }
      : {}),
    ...(input.enrollGym
      ? { gymMembership: { enabled: true, plan: input.gymPlan || 'STANDARD' } }
      : {}),
  });
  addStudent(record);
  return record;
}
