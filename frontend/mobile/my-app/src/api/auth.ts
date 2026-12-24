import { request, setSession } from './client';
export type AuthResponse = { accessToken: string; refreshToken: string; user: { name: string; email: string }; workspace: { name: string } };
type Credentials = { email: string; password: string };
type Signup = Credentials & { name: string; businessName: string };

export function login({ email, password }: Credentials, remember: boolean) {
  return submitAuth('/auth/login', { email, password }, remember);
}

export function register(input: Signup) {
  return submitAuth('/auth/register', {
    ...input, schoolEnabled: true, gymEnabled: true, barberEnabled: true,
  }, false);
}

async function submitAuth(path: string, payload: Credentials & Record<string, unknown>, remember: boolean) {
  const data = await request<AuthResponse>(path, {
    method: 'POST',
    body: JSON.stringify(payload),
  }, false);
  if (!data?.accessToken || !data.refreshToken || !data.user?.email || !data.user.name || !data.workspace?.name) {
    throw new Error('The server returned an incomplete session. Check the API address and try again.');
  }
  await setSession(data.accessToken, data.refreshToken, remember);
  return data;
}
