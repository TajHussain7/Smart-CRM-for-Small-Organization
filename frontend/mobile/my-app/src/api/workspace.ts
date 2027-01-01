import { subscription } from './subscription';
import { request } from './client';
import { listStudents } from './students';
import type { ScheduleRecord } from './teachers';

export type Named = { _id: string; name: string };
export type Invoice = {
  _id: string;
  studentId: (Named & { grade?: string; section?: string }) | null;
  invoiceNumber: string;
  month: number;
  year: number;
  amountDue: number;
  amountPaid: number;
  dueDate: string;
  status: string;
};
export type Session = {
  _id: string;
  studentId: Named | null;
  staffName?: string;
  scheduledAt: string;
  notes?: string;
  status: string;
};
export type Client = Named & {
  phone: string;
  email?: string;
  style?: string;
  preferences?: string[];
  notes?: string;
  loyaltyPoints: number;
  loyaltyTier: string;
  loyaltyMember: boolean;
};
export type Service = Named & {
  isActive?: boolean;
  priceInPaisas: number;
  durationMinutes: number;
};
export type Booking = {
  _id: string;
  clientId: Named | null;
  barberId: Named | null;
  serviceId: Service | null;
  date: string;
  time: string;
  status: string;
};
type Dashboard = {
  totalStudents: number;
  today: { classes: ScheduleRecord[] };
  fees: { monthlyCollection: number };
};
export type Payment = {
  _id: string;
  amount: number;
  paidAt: string;
  method: string;
  receiptNumber: string;
  invoiceId: { invoiceNumber: string; studentId: Named | null } | null;
};
type Alert = {
  module: 'school' | 'gym' | 'barber';
  scheduledFor?: string;
  sentAt?: string;
  lastError?: string;
  retryCount: number;
  _id: string;
  type: string;
  recipient: string;
  contact: string;
  message: string;
  channel: string;
  status: string;
  createdAt: string;
  read: boolean;
};
export const invoices = () => request<Invoice[]>('/school/invoices');
export const payments = () => request<Payment[]>('/school/invoices/payments');
export const sessions = () => request<Session[]>('/school/gym/sessions');
export const visitPath = '/school/barber/appointments';
export const studentVisits = () => request<Session[]>(visitPath);
export const visitTime = (iso: string) => new Date(iso).toLocaleString('en-GB', {
  timeZone: 'Asia/Karachi',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}) + ' PKT';
export const bookings = () => request<Booking[]>('/barber/appointments');
export const clients = () => request<Client[]>('/barber/clients');
export const services = (activeOnly = true) =>
  request<Service[]>('/barber/services?activeOnly=' + activeOnly);
export const staff = () => request<Named[]>('/users');
export const save = <T = unknown>(
  path: string,
  body: object,
  method: 'POST' | 'PATCH' = 'POST',
) => request<T>(path, { method, body: JSON.stringify(body) });

export async function alerts() {
  const rows = new Map<string, Alert>();
  let page = 1;
  while (true) {
    const result = await request<{
      data: Alert[];
      pagination: { totalPages: number };
    }>('/alerts?limit=50&page=' + page);
    for (const alert of result.data) rows.set(alert._id, alert);
    if (page >= result.pagination.totalPages || !result.data.length)
      return [...rows.values()];
    page++;
  }
}

export function invoiceStatus(bills: Invoice[], fallback: string) {
  const latest = [...bills].sort(
    (a, b) => b.year - a.year || b.month - a.month,
  )[0];
  return latest
    ? latest.status.slice(0, 1) + latest.status.slice(1).toLowerCase()
    : fallback;
}
export async function fees() {
  const [students, bills] = await Promise.all([listStudents(), invoices()]);
  return {
    students: students.map((student) => {
      const history = bills.filter((b) => b.studentId?._id === student._id);
      return {
        ...student,
        feeStatus: invoiceStatus(history, student.feeStatus),
      };
    }),
    bills,
  };
}

export async function overview() {
  const access = await subscription();
  if (!access.school) throw new Error('School access inactive. Open Subscription in the menu.');
  const [summary, school, received, training, appointments, visits, workspace] =
    await Promise.all([
      request<Dashboard>('/school/dashboard'),
      fees(),
      payments(),
      access.gym ? sessions() : [],
      access.barber ? bookings() : [],
      access.barber ? studentVisits() : [],
      request<Named>('/workspaces/me'),
    ]);
  return { access, summary, ...school, received, training, appointments, visits, workspace };
}

export function revenue(rows: Payment[], period: 'monthly' | 'weekly') {
  const now = new Date();
  const monthly = period === 'monthly';
  const dates = Array.from({ length: monthly ? 6 : 7 }, (_, i) =>
    monthly
      ? new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
      : new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() - ((now.getDay() + 6) % 7) + i,
        ),
  );
  return {
    labels: dates.map((d) =>
      d.toLocaleDateString(
        'en-US',
        monthly ? { month: 'short' } : { weekday: 'short' },
      ),
    ),
    values: dates.map((start) => {
      const end = new Date(start);
      if (monthly) end.setMonth(end.getMonth() + 1);
      else end.setDate(end.getDate() + 1);
      return (
        rows.reduce((sum, row) => {
          const date = new Date(row.paidAt);
          return date >= start && date < end ? sum + row.amount : sum;
        }, 0) / 1000
      );
    }),
  };
}

export function localDay(now = new Date()) {
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}
export function todayAttendance() {
  return request<{ present: number; late: number; markedCount: number }>(
    '/school/attendance/summary?date=' + localDay(),
  );
}
