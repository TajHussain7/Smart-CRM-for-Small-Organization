import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

function localApiUrl() {
  // A phone running Expo Go reaches the local API through the development PC.
  const host = __DEV__
    ? Constants.expoConfig?.hostUri?.split(':')[0]
    : undefined;
  const lan =
    host &&
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host) &&
    /^\d+(\.\d+){3}$/.test(host);
  const address = lan
    ? host
    : Platform.OS === 'android'
      ? '10.0.2.2'
      : 'localhost';
  return `http://${address}:5000/api/v1`;
}

const configuredUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(
  /\/+$/,
  '',
);
const useMetroProxy =
  __DEV__ &&
  Platform.OS === 'web' &&
  (!configuredUrl ||
    /^http:\/\/(localhost|127\.0\.0\.1):5000\/api\/v1$/.test(configuredUrl));
export const API_BASE_URL = useMetroProxy
  ? '/api/v1'
  : configuredUrl ||
    (__DEV__
      ? localApiUrl()
      : 'https://smart-crm-backend-cywf.onrender.com/api/v1');
let accessToken: string | null = null;
let refreshToken: string | null = null;
let initialized = false;
let generation = 0;
let refreshing: Promise<void> | null = null;
const listeners = new Set<() => void>();
export const onSessionChange = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const emit = () => listeners.forEach((listener) => listener());
async function readStored() {
  return Platform.OS === 'web'
    ? typeof localStorage === 'undefined'
      ? null
      : localStorage.getItem('crm_refresh_token')
    : SecureStore.getItemAsync('crm_refresh_token');
}
async function writeStored(value: string | null) {
  if (Platform.OS === 'web') {
    if (typeof localStorage !== 'undefined') {
      if (value) localStorage.setItem('crm_refresh_token', value);
      else localStorage.removeItem('crm_refresh_token');
    }
  } else if (value) await SecureStore.setItemAsync('crm_refresh_token', value);
  else await SecureStore.deleteItemAsync('crm_refresh_token');
}
export async function clearSession() {
  generation++;
  accessToken = null;
  refreshToken = null;
  initialized = true;
  emit();
  await writeStored(null);
}
export async function setSession(
  access: string,
  refresh: string,
  remember: boolean,
) {
  await writeStored(remember ? refresh : null);
  generation++;
  accessToken = access;
  refreshToken = refresh;
  initialized = true;
  emit();
}
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code: string | null = null,
    public data: Record<string, unknown> | null = null,
  ) {
    super(message);
  }
}
type RequestOptions = RequestInit & { timeoutMs?: number };
async function send(
  path: string,
  { timeoutMs = 20000, ...options }: RequestOptions = {},
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(API_BASE_URL + path, {
      ...options,
      signal: controller.signal,
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
    });
  } catch {
    throw new Error(
      'Cannot reach the backend. Check your connection and API address.',
    );
  } finally {
    clearTimeout(timer);
  }
}
async function parse<T>(response: Response): Promise<T> {
  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const raw = typeof json.message === 'string' ? json.message : '';
    let message = raw;
    if (/E11000|duplicate key error/i.test(raw)) {
      message = /invoiceNumber/i.test(raw)
        ? 'An invoice number conflict occurred. Please try generating invoices again.'
        : 'This record already exists. Please check your details and try again.';
    } else if (!raw || /^Internal Server Error$/i.test(raw.trim())) {
      message =
        response.status >= 500
          ? 'Something went wrong on our side. Please try again in a moment.'
          : response.status === 404
            ? 'The requested record or service could not be found. Please refresh and try again.'
            : 'Unable to complete your request. Please check your details and try again.';
    }
    throw new ApiError(
      response.status,
      message,
      json.code || null,
      json.data || null,
    );
  }
  return json.data;
}
async function refresh() {
  if (!refreshing)
    refreshing = (async () => {
      const version = generation;
      if (!initialized) {
        refreshToken = await readStored();
        initialized = true;
      }
      if (!refreshToken)
        throw new ApiError(401, 'Please log in to access your workspace.');
      try {
        const data = await parse<{ accessToken: string }>(
          await send('/auth/refresh', {
            method: 'POST',
            body: JSON.stringify({ refreshToken }),
          }),
        );
        if (version !== generation)
          throw new ApiError(401, 'Session changed. Please try again.');
        accessToken = data.accessToken;
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.status === 401 &&
          version === generation
        )
          await clearSession();
        throw error;
      }
    })().finally(() => {
      refreshing = null;
    });
  return refreshing;
}
async function fetchResponse(
  path: string,
  options: RequestOptions = {},
  authenticated = true,
): Promise<Response> {
  if (authenticated && !accessToken) await refresh();
  const version = generation;
  const token = accessToken;
  let response = await send(path, options);
  if (authenticated && response.status === 401) {
    if (version !== generation)
      throw new ApiError(401, 'Session changed. Please log in again.');
    if (token === accessToken) await refresh();
    response = await send(path, options);
    if (response.status === 401) {
      await clearSession();
      throw new ApiError(401, 'Session expired. Please log in again.');
    }
  }
  if (authenticated && version !== generation)
    throw new ApiError(401, 'Session changed. Please log in again.');
  return response;
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
  authenticated = true,
): Promise<T> {
  return parse<T>(await fetchResponse(path, options, authenticated));
}

export async function requestPdf(path: string) {
  const response = await fetchResponse(path, { headers: { Accept: 'application/pdf' } });
  if (!response.ok) await parse(response);
  if (!response.headers.get('content-type')?.includes('application/pdf')) {
    throw new Error('The server did not return a PDF.');
  }
  return response.arrayBuffer();
}
