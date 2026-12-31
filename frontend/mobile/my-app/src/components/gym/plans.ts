import type { GymPlan } from '@/api/students';

export const gymPlans: { value: GymPlan; label: string; days: number }[] = [
  { value: 'STANDARD', label: 'Standard · 30 days', days: 30 },
  { value: 'PREMIUM', label: 'Premium · 90 days', days: 90 },
  { value: 'ANNUAL', label: 'Annual · 365 days', days: 365 },
];

// Mirrors the backend: remaining days are kept, expired memberships restart today.
export function renewedExpiry(expiryDate: string, plan: GymPlan) {
  const days = gymPlans.find((item) => item.value === plan)?.days ?? 0;
  const start = Math.max(new Date(expiryDate).getTime(), Date.now());
  return new Date(start + days * 24 * 60 * 60 * 1000);
}
