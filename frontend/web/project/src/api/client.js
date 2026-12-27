/**
 * api/client.js
 * Central HTTP fetch wrapper for the Smart CRM backend.
 *
 * - Prepends VITE_API_BASE_URL to every request.
 * - Injects the JWT access token from localStorage automatically.
 * - On a 401 response (token expired), attempts a silent refresh and retries.
 * - On refresh failure, clears the session and redirects to login.
 */

const BASE_URL = import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? '/api/v1' : 'http://localhost:5000/api/v1');

// ─── Token helpers ────────────────────────────────────────────────────────────
export function getAccessToken() {
  return localStorage.getItem('crm_access_token');
}

export function getRefreshToken() {
  return localStorage.getItem('crm_refresh_token');
}

export function setTokens(accessToken, refreshToken) {
  sessionVersion++;
  localStorage.setItem('crm_access_token', accessToken);
  if (refreshToken) localStorage.setItem('crm_refresh_token', refreshToken);
}

export function clearTokens() {
  sessionVersion++;
  localStorage.removeItem('crm_access_token');
  localStorage.removeItem('crm_refresh_token');
  localStorage.removeItem('crm_user');
  localStorage.removeItem('crm_workspace');
  window.dispatchEvent(new Event('crm-session-cleared'));
}

// A single refresh promise settles all concurrent requests, including failures.
let refreshing = null
let sessionVersion = 0
async function attemptRefresh() {
  const refreshToken = getRefreshToken()
  if (!refreshToken) throw new ApiError(401, 'Please log in again.')
  const version = sessionVersion
  const res = await fetch(`${BASE_URL}/auth/refresh`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  })
  const data = await parseResponse(res)
  if (!data.accessToken || version !== sessionVersion) throw new ApiError(401, 'Session changed. Please log in again.')
  localStorage.setItem('crm_access_token', data.accessToken)
}
export async function request(path, opts = {}, retried = false) {
  const version = sessionVersion
  const token = getAccessToken()
  let response
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...opts, headers: {
      'Content-Type': 'application/json', ...opts.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    } })
  } catch {
    throw new ApiError(0, 'Unable to reach the server. Please check your internet connection and try again.')
  }
  if (version !== sessionVersion) throw new ApiError(401, 'Your session changed. Please sign in again.')
  if (response.status === 401 && !path.startsWith('/auth/')) {
    try {
      if (retried) throw new ApiError(401, 'Your session has expired. Please sign in again.')
      if (token === getAccessToken()) {
        if (!refreshing) refreshing = attemptRefresh().finally(() => { refreshing = null })
        await refreshing
      }
      return request(path, opts, true)
    } catch (error) {
      if (error.status === 401 && version === sessionVersion) {
        clearTokens()
        window.location.hash = '#login'
      }
      throw error
    }
  }
  return parseResponse(response)
}

function humanizeErrorMessage(status, rawMessage) {
  if (typeof rawMessage === 'string' && rawMessage.trim()) {
    if (/E11000|duplicate key error/i.test(rawMessage)) {
      if (/invoiceNumber/i.test(rawMessage)) {
        return 'An invoice number conflict occurred. Please try generating invoices again.'
      }
      if (/email/i.test(rawMessage)) {
        return 'A record with this email address already exists.'
      }
      if (/phone/i.test(rawMessage)) {
        return 'A record with this phone number already exists.'
      }
      if (/studentId/i.test(rawMessage)) {
        return 'A student with this ID already exists.'
      }
      return 'This record already exists. Please check your details and try again.'
    }
    if (/^Route not found$/i.test(rawMessage.trim())) {
      return 'We could not find the requested service. Please refresh the page and try again.'
    }
    if (/^Internal Server Error$/i.test(rawMessage.trim())) {
      return 'Something went wrong on our side. Please try again in a moment.'
    }
    return rawMessage
  }
  if (status === 400) return 'Please check the entered details and try again.'
  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to perform this action.'
  if (status === 404) return 'The requested record or service could not be found. Please refresh and try again.'
  if (status === 409) return 'This record already exists. Please check your details and try again.'
  if (status === 429) return 'Too many requests. Please wait a moment and try again.'
  if (status >= 500) return 'Something went wrong on our side. Please try again in a moment.'
  return 'Something went wrong. Please try again.'
}

async function parseResponse(response) {
  const json = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ApiError(
      response.status,
      humanizeErrorMessage(response.status, json.message),
      json.code || null,
      json.data || null
    );
  }

  // Backend wraps all success responses in { success, message, data }
  return json.data !== undefined ? json.data : json;
}

// ─── Error class ──────────────────────────────────────────────────────────────
export class ApiError extends Error {
  constructor(status, message, code = null, data = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

