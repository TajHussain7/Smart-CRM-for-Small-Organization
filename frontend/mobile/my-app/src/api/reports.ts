import type { Booking, Invoice, Payment, Session } from './workspace';

// Keep these rules in step with the web app: web/project/src/dashboard/report-data.js.
export const periods = [
  ['month', 'This month'],
  ['last', 'Last month'],
  ['six', '6 months'],
  ['all', 'All time'],
] as const;
export type Period = (typeof periods)[number][0];
export type Range = [Date, Date] | null;
export type ReportRow = {
  id: string;
  title: string;
  tag: string;
  time: number;
  when: string;
  detail: string;
  /** Values for the exported file, in column order. */
  cells: (string | number)[];
};

export const columns = {
  invoices: ['Student', 'Class', 'Invoice', 'Due date', 'Billed', 'Paid', 'Balance', 'Status'],
  payments: ['Student', 'Invoice', 'Receipt', 'Received', 'Amount', 'Method'],
  sessions: ['Student', 'Date and time (PKT)', 'Trainer', 'Notes', 'Status'],
  visits: ['Student', 'Date and time (PKT)', 'Barber', 'Notes', 'Status'],
  clients: ['Client', 'Date and time', 'Barber', 'Service', 'Status'],
};

export function periodRange(period: Period, now = new Date()): Range {
  const month = (offset: number) =>
    new Date(now.getFullYear(), now.getMonth() + offset, 1);
  if (period === 'month') return [month(0), month(1)];
  if (period === 'last') return [month(-1), month(0)];
  if (period === 'six') return [month(-5), month(1)];
  return null;
}

export function periodText(range: Range) {
  if (!range) return 'All time';
  const text = (date: Date) =>
    date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const first = text(range[0]);
  const last = text(new Date(range[1].getFullYear(), range[1].getMonth() - 1, 1));
  return first === last ? first : first + ' – ' + last;
}

export const money = (value: number) => 'Rs. ' + value.toLocaleString('en-PK');
export const label = (value: string) =>
  value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());

const within = (date: Date, range: Range) =>
  !range || (date >= range[0] && date < range[1]);
const sum = (values: number[]) =>
  values.reduce((total, value) => total + (Number(value) || 0), 0);
const className = (student?: { grade?: string; section?: string } | null) =>
  student?.grade ? student.grade + ' · ' + (student.section || 'A') : '';
const day = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
const moment = (value: string) =>
  new Date(value).toLocaleString('en-GB', {
    timeZone: 'Asia/Karachi',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');
// Newest first; records of the same date follow the name.
const newestFirst = (a: ReportRow, b: ReportRow) =>
  b.time - a.time || a.title.localeCompare(b.title, 'en', { numeric: true });

export function schoolReport(invoices: Invoice[], payments: Payment[], range: Range) {
  // Invoices belong to their billing month; payments to the day they were received.
  const billed = invoices.filter((i) => within(new Date(i.year, i.month - 1, 1), range));
  const received = payments.filter((p) => within(new Date(p.paidAt), range));
  const classes = new Map<
    string,
    { name: string; invoices: number; billed: number; paid: number }
  >();
  for (const invoice of billed) {
    const name = className(invoice.studentId) || 'Removed students';
    const row = classes.get(name) || { name, invoices: 0, billed: 0, paid: 0 };
    row.invoices += 1;
    row.billed += invoice.amountDue;
    row.paid += invoice.amountPaid;
    classes.set(name, row);
  }
  return {
    collected: sum(received.map((p) => p.amount)),
    billed: sum(billed.map((i) => i.amountDue)),
    outstanding: sum(billed.map((i) => i.amountDue - i.amountPaid)),
    overdue: billed.filter((i) => i.status === 'OVERDUE').length,
    classes: [...classes.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'en', { numeric: true }),
    ),
    invoices: billed
      .map((i): ReportRow => {
        const title = i.studentId?.name || 'Removed student';
        const group = className(i.studentId);
        return {
          id: i._id,
          title,
          tag: i.status,
          time: Date.parse(i.dueDate),
          when: join(group, i.invoiceNumber, 'Due ' + day(i.dueDate)),
          detail: money(i.amountPaid) + ' paid of ' + money(i.amountDue),
          cells: [title, group, i.invoiceNumber, day(i.dueDate), i.amountDue, i.amountPaid, i.amountDue - i.amountPaid, label(i.status)],
        };
      })
      .sort(newestFirst),
    payments: received
      .map((p): ReportRow => {
        const title = p.invoiceId?.studentId?.name || 'Removed student';
        const invoice = p.invoiceId?.invoiceNumber || '';
        return {
          id: p._id,
          title,
          tag: p.method,
          time: Date.parse(p.paidAt),
          when: join(day(p.paidAt), invoice),
          detail: money(p.amount) + ' received',
          cells: [title, invoice, p.receiptNumber, day(p.paidAt), p.amount, label(p.method)],
        };
      })
      .sort(newestFirst),
  };
}

function visitFigures(rows: ReportRow[], people: (string | undefined)[]) {
  const count = (...tags: string[]) => rows.filter((r) => tags.includes(r.tag)).length;
  return {
    total: rows.length,
    completed: count('COMPLETED'),
    missed: count('CANCELLED', 'NO_SHOW'),
    people: new Set(people.filter(Boolean)).size,
    rows: rows.sort(newestFirst),
  };
}

export function visitReport(visits: Session[], range: Range) {
  const rows = visits.filter((v) => within(new Date(v.scheduledAt), range));
  return visitFigures(
    rows.map((v) => {
      const title = v.studentId?.name || 'Removed student';
      const staff = v.staffName || 'Unassigned';
      return {
        id: v._id,
        title,
        tag: v.status,
        time: Date.parse(v.scheduledAt),
        when: moment(v.scheduledAt) + ' PKT',
        detail: join(staff, v.notes),
        cells: [title, moment(v.scheduledAt), staff, v.notes || '', label(v.status)],
      };
    }),
    rows.map((v) => v.studentId?._id),
  );
}

export function bookingReport(bookings: Booking[], range: Range) {
  const start = (b: Booking) => new Date(b.date + 'T' + b.time);
  const rows = bookings.filter((b) => within(start(b), range));
  return visitFigures(
    rows.map((b) => {
      const title = b.clientId?.name || 'Removed client';
      const when = b.date + ' · ' + b.time;
      const barber = b.barberId?.name || 'Unassigned';
      return {
        id: b._id,
        title,
        tag: b.status,
        time: start(b).getTime(),
        when,
        detail: join(b.serviceId?.name, barber),
        cells: [title, b.date + ' ' + b.time, barber, b.serviceId?.name || '', label(b.status)],
      };
    }),
    rows.map((b) => b.clientId?._id),
  );
}

export function toCsv(head: string[], rows: ReportRow[]) {
  return [head, ...rows.map((r) => r.cells)]
    .map((row) =>
      row
        .map((value) => {
          const text = String(value);
          // Stop spreadsheets from running text that looks like a formula.
          const safe = /^[=+@-]/.test(text.trimStart()) ? "'" + text : text;
          return '"' + safe.replaceAll('"', '""') + '"';
        })
        .join(','),
    )
    .join('\r\n');
}

const escape = (value: string | number) =>
  String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function toHtml(title: string, head: string[], rows: ReportRow[]) {
  const line = (tag: string, cells: (string | number)[]) =>
    '<tr>' + cells.map((c) => `<${tag}>${escape(c)}</${tag}>`).join('') + '</tr>';
  return (
    '<html><head><meta charset="utf-8"><style>body{font-family:sans-serif;padding:24px;color:#132c50}' +
    'h1{font-size:20px}table{width:100%;border-collapse:collapse;font-size:11px}' +
    'th,td{text-align:left;padding:6px;border-bottom:1px solid #dfe7f3}tr{break-inside:avoid}</style></head><body>' +
    `<h1>${escape(title)}</h1><table><thead>${line('th', head)}</thead><tbody>` +
    rows.map((r) => line('td', r.cells)).join('') +
    '</tbody></table></body></html>'
  );
}
