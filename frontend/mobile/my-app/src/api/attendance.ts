import { request } from './client'
import { listStudents as getStudents } from './students'

type Entry = {
  _id: string
  studentId: { _id: string } | null
  status: string
  note?: string
}
type Summary = {
  totalStudents: number
  markedCount: number
  present: number
  absent: number
  late: number
  leave: number
}
type Change = {
  studentId: string
  entryId?: string
  status: string
  note?: string
}

const base = '/school/attendance'

export async function loadAttendance(date: string) {
  const [students, entries, summary] = await Promise.all([
    getStudents(),
    request<Entry[]>(base + '?date=' + date),
    request<Summary>(base + '/summary?date=' + date),
  ])
  const byStudent = new Map(entries.map(entry => [entry.studentId?._id, entry]))
  const rows = students.map(student => ({
    ...student,
    group: student.grade + ' · ' + student.section,
    entry: byStudent.get(student._id),
  }))
  return { date, summary, rows }
}

export function saveAttendance(date: string, changes: Change[]) {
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
