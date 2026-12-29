import { kinshipNote } from './student-notes';
import { tuitionFor } from './tuition';
import { createStudent, studentClassLevel } from '@/api/students';
import { addStudent } from './students-store';

export type Admission = {
  name: string;
  grade: string;
  section: string;
  guardian: string;
  phone: string;
  email: string;
  kinship: boolean;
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

  const record = await createStudent({
    name,
    grade,
    classLevel: studentClassLevel(grade),
    section,
    guardianName,
    guardianPhone,
    ...(guardianEmail ? { guardianEmail } : {}),
    monthlyFee: fee.monthlyFee,
    ...(input.kinship
      ? { notes: kinshipNote }
      : {}),
  });
  addStudent(record);
  return record;
}
