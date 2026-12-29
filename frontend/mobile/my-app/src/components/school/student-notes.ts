export type StudentDetails = { address: string; kinship?: boolean; birthDate?: string; gender?: string; bloodGroup?: string; emergencyPhone?: string };
export const kinshipNote = 'Kinship (10% annual sibling discount applied)';
const prefix = 'CRM_STUDENT_DETAILS_V1:';
export function readStudentNotes(notes = ''): StudentDetails {
  if (notes.startsWith(prefix)) { try { const value = JSON.parse(notes.slice(prefix.length)); if (value && typeof value.address === 'string') return value; } catch { /* Legacy notes remain readable. */ } }
  if (notes === kinshipNote || notes.endsWith(' · ' + kinshipNote)) {
    return { address: notes.slice(0, -kinshipNote.length).replace(/ · $/, ''), kinship: true };
  }
  return { address: notes };
}
export function writeStudentNotes(details: StudentDetails) { return prefix + JSON.stringify(details); }
