import { request } from './client';

export type Access = {
  plan: string;
  status: string;
  expiresAt: string | null;
  school: boolean;
  gym: boolean;
  barber: boolean;
  revision: number;
};
export type Plan = Pick<Access, 'plan' | 'status' | 'expiresAt' | 'revision'>;
export type Owner = Plan & {
  _id: string;
  name: string;
  ownerName: string;
  ownerEmail: string;
  createdAt: string;
  own: boolean;
  terms: { months: number; activateUntil: string; renewUntil: string }[];
};
export const subscription = () =>
  request<Access & { superAdmin: boolean; monthlyPrice: number | null }>('/subscriptions/me');
export async function management() {
  const account = await subscription();
  const owners = account.superAdmin ? await request<Owner[]>('/subscriptions') : [];
  return { account, owners };
}

export const TRIAL_DAYS = 14;
export const longDate = (value: string) =>
  new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const readable = (value: string) => value[0].toUpperCase() + value.slice(1).toLowerCase();
const names: Record<string, string> = { TRIAL: 'Free trial', BASIC: 'Basic (Paid)', LEGACY: 'Legacy plan' };

// Keep in step with planState in the web app (dashboard/plan-format.js).
export function planState({ plan, status, expiresAt }: Pick<Access, 'plan' | 'status' | 'expiresAt'>) {
  const days = expiresAt ? Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 86400000)) : null;
  const active = status === 'ACTIVE';
  const note = !active ? readable(status) : days === null ? '' : `${days} day${days === 1 ? '' : 's'} left`;
  const tone = !active ? 'bad' : days !== null && days <= 3 ? 'warn' : plan === 'TRIAL' ? 'trial' : 'good';
  return { days, active, note, name: names[plan], tone: tone as 'bad' | 'warn' | 'trial' | 'good' };
}
