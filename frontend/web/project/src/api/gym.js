/**
 * api/gym.js
 * Frontend API calls for Gym Management Module.
 */

import { request } from './client.js';

export async function getTrainers() {
  return request('/users');
}

// ─── Dashboard ─────────────────────────────────────────────────────────────
export async function getGymDashboard() {
  return request('/gym/dashboard');
}

// ─── Members ───────────────────────────────────────────────────────────────
export async function getEligibleStudents(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.append('search', params.search);
  if (params.grade) query.append('grade', params.grade);
  if (params.section) query.append('section', params.section);
  if (params.page) query.append('page', String(params.page));
  if (params.limit) query.append('limit', String(params.limit));

  const qs = query.toString();
  return request(`/gym/members/eligible-students${qs ? `?${qs}` : ''}`);
}

export async function getMembers(params = {}) {
  const query = new URLSearchParams();
  if (params.search) query.append('search', params.search);
  if (params.plan) query.append('plan', params.plan);
  if (params.status) query.append('status', params.status);
  if (params.studentId) query.append('studentId', params.studentId);

  const qs = query.toString();
  return request(`/gym/members${qs ? `?${qs}` : ''}`);
}

export async function getMemberById(id) {
  return request(`/gym/members/${id}`);
}

export async function createMember(data) {
  return request('/gym/members', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateMember(id, data) {
  return request(`/gym/members/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

/**
 * Renewing twice extends the membership twice. When the outcome is unknown
 * (connection lost or server error), check the member before reporting failure.
 */
export async function renewMember(member, plan) {
  try {
    return await request(`/gym/members/${member._id}/renew`, {
      method: 'PATCH',
      body: JSON.stringify({ plan }),
    });
  } catch (error) {
    if (error.status >= 400 && error.status < 500) throw error;
    const latest = await getMemberById(member._id).catch(() => null);
    if (!latest) throw new Error('Could not confirm the renewal. Check the expiry date before trying again.', { cause: error });
    if (latest.expiryDate !== member.expiryDate) return latest;
    throw error;
  }
}

// ─── Training Sessions ─────────────────────────────────────────────────────
export async function getSessions(params = {}) {
  const query = new URLSearchParams();
  if (params.trainerId) query.append('trainerId', params.trainerId);
  if (params.memberId) query.append('memberId', params.memberId);
  if (params.status) query.append('status', params.status);

  const qs = query.toString();
  return request(`/school/gym/sessions${qs ? `?${qs}` : ''}`);
}

export async function createSession(data) {
  return request('/school/gym/sessions', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateSessionStatus(id, status) {
  return request(`/school/gym/sessions/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

// ─── Reports ───────────────────────────────────────────────────────────────
export async function getGymReports() {
  return request('/gym/reports');
}

