/**
 * api/auth.js
 * Authentication & workspace API calls for the Smart CRM frontend.
 */

import { request, setTokens, clearTokens } from './client.js';

// ─── Register (initiates registration & sends email verification OTP) ────────
/**
 * @param {{ name: string, email: string, password: string, businessName: string,
 *           schoolEnabled?: boolean, gymEnabled?: boolean, barberEnabled?: boolean }} input
 */
export async function register(input) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// ─── Verify registration email OTP ───────────────────────────────────────────
/**
 * @param {{ email: string, otp: string }} input
 */
export async function verifyEmail(input) {
  const data = await request('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(input),
  });

  // Persist tokens and session only after successful OTP verification
  setTokens(data.accessToken, data.refreshToken);
  persistSession(data.user, data.workspace);

  return data;
}

// ─── Resend registration email verification OTP ──────────────────────────────
/**
 * @param {string} email
 */
export async function resendVerificationOtp(email) {
  return request('/auth/resend-verification-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

// ─── Forgot password: request reset OTP ──────────────────────────────────────
/**
 * @param {string} email
 */
export async function forgotPassword(email) {
  return request('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

// ─── Resend password reset OTP ───────────────────────────────────────────────
/**
 * @param {string} email
 */
export async function resendResetOtp(email) {
  return request('/auth/resend-reset-otp', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

// ─── Verify password reset OTP (returns single-use resetToken) ───────────────
/**
 * @param {{ email: string, otp: string }} input
 */
export async function verifyResetOtp(input) {
  return request('/auth/verify-reset-otp', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

// ─── Complete password reset with resetToken ─────────────────────────────────
/**
 * @param {{ email: string, resetToken: string, newPassword: string }} input
 */
export async function resetPassword(input) {
  return request('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function requestEmailChange(newEmail) {
  return request('/auth/change-email/request', {
    method: 'POST',
    body: JSON.stringify({ newEmail }),
  });
}

export async function resendEmailChangeOtp(newEmail) {
  return request('/auth/change-email/resend', {
    method: 'POST',
    body: JSON.stringify({ newEmail }),
  });
}

export async function verifyEmailChange(input) {
  const data = await request('/auth/change-email/verify', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  persistSession(data.user, data.workspace);
  return data;
}

export async function cancelEmailChange(newEmail) {
  return request('/auth/change-email/cancel', {
    method: 'POST',
    body: JSON.stringify(newEmail ? { newEmail } : {}),
  });
}

// ─── Login ───────────────────────────────────────────────────────────────────
/**
 * @param {{ email: string, password: string }} credentials
 */
export async function login(credentials) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  });

  setTokens(data.accessToken, data.refreshToken);

  // Prefer the workspace returned by login; fall back to /workspaces/me if absent
  const workspace = data.workspace || (await getMyWorkspace());
  persistSession(data.user, workspace);

  return { user: data.user, workspace };
}

// ─── Demo Workspace Login ─────────────────────────────────────────────────────
export async function loginDemo() {
  const data = await request('/auth/demo', {
    method: 'POST',
  });

  setTokens(data.accessToken, data.refreshToken);
  persistSession(data.user, data.workspace);

  return { user: data.user, workspace: data.workspace };
}

// ─── Logout ──────────────────────────────────────────────────────────────────
export function logout() {
  clearTokens();
  window.location.hash = '#login';
}

// ─── Get current user (from token) ───────────────────────────────────────────
export async function getCurrentUser() {
  return request('/auth/me');
}

// ─── Get workspace for the authenticated user ─────────────────────────────────
export async function getMyWorkspace() {
  return request('/workspaces/me');
}

// ─── Refresh access token ─────────────────────────────────────────────────────
export async function refreshToken(token) {
  return request('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: token }),
  });
}

// ─── Persist session to localStorage ─────────────────────────────────────────
function persistSession(user, workspace) {
  if (user) localStorage.setItem('crm_user', JSON.stringify(user));
  if (workspace) localStorage.setItem('crm_workspace', JSON.stringify(workspace));
}

// ─── Restore session from localStorage ───────────────────────────────────────
export function getStoredSession() {
  try {
    const user = JSON.parse(localStorage.getItem('crm_user') || 'null');
    const workspace = JSON.parse(localStorage.getItem('crm_workspace') || 'null');
    return { user, workspace };
  } catch {
    return { user: null, workspace: null };
  }
}

export async function getProfile() {
  return request('/auth/profile');
}

export async function updateProfile(input) {
  const data = await request('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  const { user } = getStoredSession();
  if (user) localStorage.setItem('crm_user', JSON.stringify({ ...user, name: data.name }));
  return data;
}