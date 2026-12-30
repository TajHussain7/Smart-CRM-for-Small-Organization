import { request } from './client.js'
import { getStudents } from './school.js'

const base = '/school/attendance'

export async function loadAttendance(date) {
  const [students, entries, summary] = await Promise.all([
    getStudents(),
    request(base + '?date=' + date),
    request(base + '/summary?date=' + date),
  ])
  const byStudent = new Map(entries.map(entry => [entry.studentId?._id, entry]))
  const rows = students.map(student => ({
    ...student,
    group: student.grade + ' · ' + student.section,
    entry: byStudent.get(student._id),
  }))
  return { date, summary, rows }
}

export function saveAttendance(date, changes) {
  if (!changes.length) throw new Error('Choose at least one status.')
  const records = changes.map(({ studentId, status, note }) => ({ studentId, status, note }))
  if (records.length > 1) {
    return request(base + '/bulk', {
      method: 'POST',
      body: JSON.stringify({ date, records }),
    })
  }
  const { entryId } = changes[0]
  const { status, note } = records[0]
  return request(entryId ? base + '/' + entryId : base, {
    method: entryId ? 'PATCH' : 'POST',
    body: JSON.stringify(entryId ? { status, note } : { date, ...records[0] }),
  })
}
