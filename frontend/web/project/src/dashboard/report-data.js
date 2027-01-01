// Report figures shared by the School, Gym and Barber tabs.
// Keep the rules in step with the mobile app: my-app/src/api/reports.ts.
export const PERIODS = [
  ['month', 'This month'],
  ['last', 'Last month'],
  ['six', 'Last 6 months'],
  ['all', 'All time'],
]

export function periodRange(period, now = new Date()) {
  const month = offset => new Date(now.getFullYear(), now.getMonth() + offset, 1)
  if (period === 'month') return [month(0), month(1)]
  if (period === 'last') return [month(-1), month(0)]
  if (period === 'six') return [month(-5), month(1)]
  return null
}

export function periodText(range) {
  if (!range) return 'All time'
  const text = date => date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const first = text(range[0])
  const last = text(new Date(range[1].getFullYear(), range[1].getMonth() - 1, 1))
  return first === last ? first : `${first} – ${last}`
}

const within = (date, range) => !range || (date >= range[0] && date < range[1])
const sum = (rows, pick) => rows.reduce((total, row) => total + (Number(pick(row)) || 0), 0)
const className = student => student?.grade ? `${student.grade} · ${student.section || 'A'}` : ''

export const label = value =>
  String(value || '').replaceAll('_', ' ').toLowerCase().replace(/^./, c => c.toUpperCase())

const day = value => new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const moment = value => new Date(value).toLocaleString('en-GB', {
  timeZone: 'Asia/Karachi', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
})
// Newest first; records of the same date follow the student name.
const newestFirst = (a, b) =>
  b.time - a.time || a.cells[0].localeCompare(b.cells[0], 'en', { numeric: true })

export function schoolReport({ invoices, payments }, range) {
  // Invoices belong to their billing month; payments to the day they were received.
  const billed = invoices.filter(i => within(new Date(i.year, i.month - 1, 1), range))
  const received = payments.filter(p => within(new Date(p.paidAt), range))
  const classes = new Map()
  for (const invoice of billed) {
    const name = className(invoice.studentId) || 'Removed students'
    const row = classes.get(name) || { name, invoices: 0, billed: 0, paid: 0 }
    row.invoices += 1
    row.billed += invoice.amountDue
    row.paid += invoice.amountPaid
    classes.set(name, row)
  }
  return {
    collected: sum(received, p => p.amount),
    billed: sum(billed, i => i.amountDue),
    outstanding: sum(billed, i => i.amountDue - i.amountPaid),
    overdue: billed.filter(i => i.status === 'OVERDUE').length,
    classes: [...classes.values()].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })),
    invoices: billed.map(i => ({
      id: i._id,
      tag: i.status,
      time: Date.parse(i.dueDate),
      cells: [
        i.studentId?.name || 'Removed student', className(i.studentId), i.invoiceNumber, day(i.dueDate),
        i.amountDue, i.amountPaid, i.amountDue - i.amountPaid, label(i.status),
      ],
    })).sort(newestFirst),
    payments: received.map(p => ({
      id: p._id,
      tag: p.method,
      time: Date.parse(p.paidAt),
      cells: [
        p.invoiceId?.studentId?.name || 'Removed student', p.invoiceId?.invoiceNumber || '',
        p.receiptNumber, day(p.paidAt), p.amount, label(p.method),
      ],
    })).sort(newestFirst),
  }
}

export function visitReport(visits, range) {
  const rows = visits.filter(v => within(new Date(v.scheduledAt), range))
  const count = (...statuses) => rows.filter(v => statuses.includes(v.status)).length
  return {
    total: rows.length,
    completed: count('COMPLETED'),
    missed: count('CANCELLED', 'NO_SHOW'),
    students: new Set(rows.map(v => v.studentId?._id).filter(Boolean)).size,
    rows: rows.map(v => ({
      id: v._id,
      tag: v.status,
      time: Date.parse(v.scheduledAt),
      cells: [
        v.studentId?.name || 'Removed student', moment(v.scheduledAt),
        v.staffName || 'Unassigned', v.notes || '', label(v.status),
      ],
    })).sort(newestFirst),
  }
}

export function monthlyPayments(payments, now = new Date()) {
  const total = sum(payments.filter(p => within(new Date(p.paidAt), periodRange('six', now))), p => p.amount)
  return Array.from({ length: 6 }, (_, i) => {
    const start = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const range = [start, new Date(start.getFullYear(), start.getMonth() + 1, 1)]
    const rows = payments.filter(p => within(new Date(p.paidAt), range))
    const amount = sum(rows, p => p.amount)
    return { month: periodText(range), count: rows.length, amount, share: total ? Math.round(100 * amount / total) : 0 }
  })
}

export function toCsv(columns, rows) {
  return [columns.map(c => c.label), ...rows.map(r => r.cells)]
    .map(row => row.map(value => {
      const text = String(value)
      // Stop spreadsheets from running text that looks like a formula.
      const safe = /^[=+@-]/.test(text.trimStart()) ? "'" + text : text
      return '"' + safe.replaceAll('"', '""') + '"'
    }).join(','))
    .join('\r\n')
}
