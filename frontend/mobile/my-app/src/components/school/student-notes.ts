export type StudentDetails = { address: string; kinship?: boolean; birthDate?: string; gender?: string; bloodGroup?: string; emergencyPhone?: string };
export const kinshipNote = 'Kinship (10% annual sibling discount applied)';
export const customKinshipNote = 'Kinship (custom monthly fee)';
const prefix = 'CRM_STUDENT_DETAILS_V1:';
export function readStudentNotes(notes = ''): StudentDetails {
  if (notes.startsWith(prefix)) { try { const value = JSON.parse(notes.slice(prefix.length)); if (value && typeof value.address === 'string') return value; } catch { /* Legacy notes remain readable. */ } }
  const marker = [kinshipNote, customKinshipNote].find(note =>
    notes === note || notes.endsWith(' · ' + note));
  if (marker) {
    return { address: notes.slice(0, -marker.length).replace(/ · $/, ''), kinship: true };
  }
  return { address: notes };
}
export function writeStudentNotes(details: StudentDetails) { return prefix + JSON.stringify(details); }
