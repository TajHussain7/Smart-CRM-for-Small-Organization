import type { Href } from 'expo-router';

// The assistant answers with web addresses. These are the matching mobile screens.
const screens: Record<string, Href> = {
  '#school-dashboard': '/school-dashboard',
  '#school-fees': '/fee-management',
  '#school-attendance': '/bulk-attendance',
  '#school-alerts': '/alerts',
  '#school-teachers': '/teacher-timetable',
  '#students': '/students',
  '#gym-members': '/gym-members',
  '#gym-sessions': '/gym-training',
  '#barber-students': '/barber/student-visits',
};

/** Returns null for web pages that the mobile app does not have. */
export function mobileScreen(href: string): Href | null {
  const student = /^#student\/([a-f\d]{24})$/i.exec(href);
  if (student) return `/student/${student[1]}`;
  return Object.hasOwn(screens, href) ? screens[href] : null;
}
