import { request } from './client';
export const classLevels: Record<string, string> = { 'Play Group': 'PLAY_GROUP', Nursery: 'NURSERY', '1st': 'ONE', '2nd': 'TWO', '3rd': 'THREE', '4th': 'FOUR', '5th': 'FIVE', '6th': 'SIX', '7th': 'SEVEN', '8th': 'EIGHT', '9th': 'NINE', '10th': 'TEN' };
export type ClassFeeDetails = { tuition: number; admission: number; term: number; computer: number; lab: number; activity: number; sport: number; library: number; total: number };
export const classFeeStructure: Record<string, ClassFeeDetails> = {
  'Play Group': { tuition: 15500, admission: 1200, term: 1000, computer: 0, lab: 0, activity: 700, sport: 700, library: 0, total: 19100 },
  Nursery: { tuition: 16300, admission: 1200, term: 1000, computer: 0, lab: 0, activity: 700, sport: 700, library: 0, total: 19900 },
  '1st': { tuition: 17130, admission: 1200, term: 1000, computer: 800, lab: 550, activity: 700, sport: 700, library: 0, total: 22080 },
  '2nd': { tuition: 17710, admission: 1200, term: 1000, computer: 800, lab: 550, activity: 700, sport: 700, library: 0, total: 22660 },
  '3rd': { tuition: 18550, admission: 1200, term: 1000, computer: 900, lab: 650, activity: 700, sport: 700, library: 0, total: 23700 },
  '4th': { tuition: 18630, admission: 1200, term: 1100, computer: 900, lab: 700, activity: 700, sport: 700, library: 400, total: 24330 },
  '5th': { tuition: 19190, admission: 1200, term: 1200, computer: 1000, lab: 800, activity: 700, sport: 700, library: 400, total: 25190 },
  '6th': { tuition: 19550, admission: 1200, term: 1300, computer: 1000, lab: 800, activity: 700, sport: 700, library: 400, total: 25650 },
  '7th': { tuition: 20500, admission: 1200, term: 1500, computer: 1000, lab: 800, activity: 700, sport: 700, library: 400, total: 26800 },
  '8th': { tuition: 21420, admission: 1200, term: 1700, computer: 1000, lab: 1000, activity: 700, sport: 700, library: 400, total: 28120 },
  '9th': { tuition: 22700, admission: 1200, term: 1800, computer: 1000, lab: 1000, activity: 700, sport: 700, library: 400, total: 29500 },
  '10th': { tuition: 23820, admission: 1200, term: 2000, computer: 1000, lab: 1000, activity: 700, sport: 700, library: 400, total: 30820 },
};
export const studentGrades = Object.keys(classLevels);
export function studentClassLevel(grade: string) {
  if (!classLevels[grade]) throw new Error('This class is not supported by the backend. Select a supported class.');
  return classLevels[grade];
}
export type GymPlan = 'STANDARD' | 'PREMIUM' | 'ANNUAL';
export type StudentRecord = { _id: string; studentId: string; name: string; grade: string; classLevel: string; section: string; guardianName: string; guardianPhone: string; guardianEmail?: string; monthlyFee: number; feeStatus: string; notes?: string; admissionDate?: string; isGymMember?: boolean; gymMembership?: { _id: string; membershipId: string; plan: GymPlan; expiryDate: string; status: string } | null };
export type StudentInput = Omit<StudentRecord, '_id' | 'feeStatus' | 'studentId' | 'isGymMember' | 'gymMembership'> & { studentId?: string; gymMembership?: { enabled: boolean; plan?: GymPlan; notes?: string } };
export type PaginatedStudents = { items: StudentRecord[]; total: number; page: number; limit: number; totalPages: number; hasMore: boolean };
export const listStudents = () => request<StudentRecord[]>('/school/students');
export const searchStudents = (params: { search?: string; grade?: string; section?: string; page?: number; limit?: number; excludeGymMembers?: boolean; gymMembersOnly?: boolean } = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.append('search', params.search);
  if (params.grade) query.append('grade', params.grade);
  if (params.section) query.append('section', params.section);
  if (params.page) query.append('page', String(params.page));
  if (params.limit) query.append('limit', String(params.limit));
  if (params.excludeGymMembers) query.append('excludeGymMembers', 'true');
  if (params.gymMembersOnly) query.append('gymMembersOnly', 'true');
  const qs = query.toString();
  return request<PaginatedStudents>(`/school/students/search${qs ? `?${qs}` : ''}`);
};
export const getEligibleGymStudents = (params: { search?: string; page?: number; limit?: number } = {}) => {
  const query = new URLSearchParams();
  if (params.search) query.append('search', params.search);
  if (params.page) query.append('page', String(params.page));
  if (params.limit) query.append('limit', String(params.limit));
  const qs = query.toString();
  return request<PaginatedStudents>(`/gym/members/eligible-students${qs ? `?${qs}` : ''}`);
};
export const createGymMember = (input: { studentId: string; plan: GymPlan; notes?: string }) =>
  request<{ _id: string; membershipId: string; name: string; plan: GymPlan }>('/gym/members', { method: 'POST', body: JSON.stringify(input) });
export const getStudent = (id: string) => request<StudentRecord>('/school/students/' + encodeURIComponent(id));
export const createStudent = (input: StudentInput) => request<StudentRecord>('/school/students', { method: 'POST', body: JSON.stringify(input) });
export const editStudent = (id: string, input: Partial<StudentInput>) => request<StudentRecord>('/school/students/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(input) });
export const deleteStudent = (id: string) => request<StudentRecord>('/school/students/' + encodeURIComponent(id), { method: 'DELETE' });
