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
};
export const subscription = () =>
  request<Access & { superAdmin: boolean; monthlyPrice: number | null }>('/subscriptions/me');
export async function management() {
  const account = await subscription();
  const owners = account.superAdmin ? await request<Owner[]>('/subscriptions') : [];
  return { account, owners };
}
