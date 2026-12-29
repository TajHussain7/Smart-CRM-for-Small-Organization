const kinshipNote = 'Kinship (10% annual sibling discount applied)'
const prefix = 'CRM_STUDENT_DETAILS_V1:'
export function readStudentNotes(notes = '') {
  if (notes.startsWith(prefix)) {
    try { const value = JSON.parse(notes.slice(prefix.length)); if (value && typeof value.address === 'string') return value } catch { /* Preserve legacy notes. */ }
  }
  if (notes === kinshipNote || notes.endsWith(' · ' + kinshipNote)) {
    return { address: notes.slice(0, -kinshipNote.length).replace(/ · $/, ''), kinship: true }
  }
  return { address: notes }
}
export function updateStudentAddress(notes, address) {
  const details = readStudentNotes(notes)
  if (notes?.startsWith(prefix)) return prefix + JSON.stringify({ ...details, address })
  return details.kinship ? [address, kinshipNote].filter(Boolean).join(' · ') : address
}
