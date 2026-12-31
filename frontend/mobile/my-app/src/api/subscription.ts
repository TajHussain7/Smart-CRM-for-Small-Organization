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
export type School = Access & { _id: string; name: string };
export const subscription = () => request<Access & { superAdmin: boolean }>('/subscriptions/me');
export async function management() {
  const account = await subscription();
  const schools = account.superAdmin ? await request<School[]>('/subscriptions') : [];
  return { account, schools };
}
