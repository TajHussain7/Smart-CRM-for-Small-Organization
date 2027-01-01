import { ApiError, request } from './client';
export const classLevels: Record<string, string> = { 'Play Group': 'PLAY_GROUP', Nursery: 'NURSERY', '1st': 'ONE', '2nd': 'TWO', '3rd': 'THREE', '4th': 'FOUR', '5th': 'FIVE', '6th': 'SIX', '7th': 'SEVEN', '8th': 'EIGHT', '9th': 'NINE', '10th': 'TEN' };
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
type Renewable = { _id: string; expiryDate: string };
// Renewing twice extends the membership twice. When the outcome is unknown
// (connection lost or server error), check the member before reporting failure.
export async function renewGymMember(member: Renewable, plan: GymPlan): Promise<Renewable> {
  const path = '/gym/members/' + encodeURIComponent(member._id);
  try {
    return await request<Renewable>(path + '/renew', { method: 'PATCH', body: JSON.stringify({ plan }) });
  } catch (error) {
    if (error instanceof ApiError && error.status < 500) throw error;
    const latest = await request<Renewable>(path).catch(() => null);
    if (!latest) throw new Error('Could not confirm the renewal. Check the expiry date before trying again.');
    if (latest.expiryDate !== member.expiryDate) return latest;
    throw error;
  }
}
export const getStudent = (id: string) => request<StudentRecord>('/school/students/' + encodeURIComponent(id));
export const createStudent = (input: StudentInput) => request<StudentRecord>('/school/students', { method: 'POST', body: JSON.stringify(input) });
export const editStudent = (id: string, input: Partial<StudentInput>) => request<StudentRecord>('/school/students/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(input) });
