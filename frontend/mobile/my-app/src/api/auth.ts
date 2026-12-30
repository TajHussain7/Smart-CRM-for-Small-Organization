import { request, setSession } from './client';

export type AuthResponse = {
  accessToken: string;
  refreshToken: string;
  welcomeEmailSent?: boolean;
  user: { name: string; email: string; isEmailVerified?: boolean };
  workspace: { name: string };
};

export type OtpChallengeResponse = {
  email: string;
  requiresVerification?: boolean;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
};

export type VerifyResetOtpResponse = {
  email: string;
  resetToken: string;
  expiresInSeconds: number;
};

async function saveSession(data: AuthResponse, remember: boolean) {
  if (!data?.accessToken || !data.refreshToken || !data.user?.email || !data.user.name || !data.workspace?.name) {
    throw new Error('The server returned an incomplete session. Check the API address and try again.');
  }
  await setSession(data.accessToken, data.refreshToken, remember);
  return data;
}

export async function login(input: { email: string; password: string }, remember: boolean) {
  const data = await request<AuthResponse>(
    '/auth/login',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
  return saveSession(data, remember);
}

export async function registerStart(input: {
  name: string;
  email: string;
  password: string;
  businessName: string;
}) {
  return request<OtpChallengeResponse>(
    '/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({ ...input, schoolEnabled: true, gymEnabled: true, barberEnabled: true }),
    },
    false
  );
}

export async function verifyEmailOtp(input: { email: string; otp: string }, remember = true) {
  const data = await request<AuthResponse>(
    '/auth/verify-email',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
  return saveSession(data, remember);
}

export async function resendVerificationOtp(email: string) {
  return request<OtpChallengeResponse>(
    '/auth/resend-verification-otp',
    { method: 'POST', body: JSON.stringify({ email }) },
    false
  );
}

export async function forgotPassword(email: string) {
  return request<OtpChallengeResponse>(
    '/auth/forgot-password',
    { method: 'POST', body: JSON.stringify({ email }) },
    false
  );
}

export async function resendResetOtp(email: string) {
  return request<OtpChallengeResponse>(
    '/auth/resend-reset-otp',
    { method: 'POST', body: JSON.stringify({ email }) },
    false
  );
}

export async function verifyResetOtp(input: { email: string; otp: string }) {
  return request<VerifyResetOtpResponse>(
    '/auth/verify-reset-otp',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
}

export async function resetPassword(input: {
  email: string;
  resetToken: string;
  newPassword: string;
}) {
  return request<{ email: string }>(
    '/auth/reset-password',
    { method: 'POST', body: JSON.stringify(input) },
    false
  );
}

export async function requestEmailChange(newEmail: string) {
  return request<{ newEmail: string; expiresInSeconds: number; resendCooldownSeconds: number }>(
    '/auth/change-email/request',
    { method: 'POST', body: JSON.stringify({ newEmail }) },
    true
  );
}

export async function resendEmailChangeOtp(newEmail: string) {
  return request<{ newEmail: string; expiresInSeconds: number; resendCooldownSeconds: number }>(
    '/auth/change-email/resend',
    { method: 'POST', body: JSON.stringify({ newEmail }) },
    true
  );
}

export async function verifyEmailChange(input: { newEmail: string; otp: string }) {
  return request<{ user: { id: string; name: string; email: string; isEmailVerified: boolean }; workspace: { name: string } }>(
    '/auth/change-email/verify',
    { method: 'POST', body: JSON.stringify(input) },
    true
  );
}

export async function cancelEmailChange(newEmail?: string) {
  return request<{ cancelled?: boolean }>(
    '/auth/change-email/cancel',
    { method: 'POST', body: JSON.stringify(newEmail ? { newEmail } : {}) },
    true
  );
}

// Legacy helper retained for compatibility with login callers
export async function authenticate(
  input: { email: string; password: string; name?: string; businessName?: string },
  register: boolean,
  remember: boolean
) {
  if (register) {
    return registerStart({
      email: input.email,
      password: input.password,
      name: input.name || '',
      businessName: input.businessName || '',
    });
  }
  return login({ email: input.email, password: input.password }, remember);
}

export type ProfileFields = {
  name: string;
  phone: string;
  address: string;
  bio: string;
};

export type Profile = ProfileFields & {
  id: string;
  email: string;
  isEmailVerified: boolean;
};

export function getProfile() {
  return request<Profile>('/auth/profile');
}

export function updateProfile(fields: ProfileFields) {
  const name = fields.name.trim();
  const phone = fields.phone.trim();
  const address = fields.address.trim();
  const bio = fields.bio.trim();

  if (name.length < 2 || name.length > 80) {
    throw new Error('Full name must be between 2 and 80 characters.');
  }
  if (phone && !/^\+?\d[\d\s-]{6,18}$/.test(phone)) {
    throw new Error('Enter a valid phone number or leave it blank.');
  }
  if (address.length > 200 || bio.length > 300) {
    throw new Error('Use up to 200 characters for address and 300 for personal details.');
  }

  return request<Profile>('/auth/profile', {
    method: 'PATCH',
    body: JSON.stringify({ name, phone, address, bio }),
  });
}
