import type { GymPlan } from '@/api/students';

// Keep the prices in step with the web app: web/project/src/gym/GymApp.jsx
export const gymPlans: { value: GymPlan; label: string; days: number; price: number }[] = [
  { value: 'STANDARD', label: 'Standard · 30 days (Rs. 5,000)', days: 30, price: 5000 },
  { value: 'PREMIUM', label: 'Premium · 90 days (Rs. 8,000)', days: 90, price: 8000 },
  { value: 'ANNUAL', label: 'Annual · 365 days (Rs. 60,000)', days: 365, price: 60000 },
];

// Mirrors the backend: remaining days are kept, expired memberships restart today.
export function renewedExpiry(expiryDate: string, plan: GymPlan) {
  const days = gymPlans.find((item) => item.value === plan)?.days ?? 0;
  const start = Math.max(new Date(expiryDate).getTime(), Date.now());
  return new Date(start + days * 24 * 60 * 60 * 1000);
}
