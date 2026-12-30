/**
 * api/barber.js
 * Frontend API calls for Barber Shop Module.
 */

import { request } from './client.js';

export async function getBarbers() {
  return request('/users');
}

// ─── Dashboard ─────────────────────────────────────────────────────────────
function dayKey(day) {
  return [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
}

function dailyCounts(rows) {
  return {
    appointments: rows.filter(row => row.status !== 'CANCELLED').length,
    completed: rows.filter(row => row.status === 'COMPLETED').length,
    cancelled: rows.filter(row => row.status === 'CANCELLED').length,
  };
}

export async function getBarberDashboard() {
  return dailyCounts(await getAppointments({ date: dayKey(new Date()) }));
}

// ─── Clients ───────────────────────────────────────────────────────────────
export async function getClients(search = '') {
  const qs = search ? `?search=${encodeURIComponent(search)}` : '';
  return request(`/barber/clients${qs}`);
}

export async function getClientById(id) {
  return request(`/barber/clients/${id}`);
}

export async function createClient(data) {
  return request('/barber/clients', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateClient(id, data) {
  return request(`/barber/clients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

// ─── Services ──────────────────────────────────────────────────────────────
export function createCuttingService() {
  return request('/barber/services', {
    method: 'POST',
    body: JSON.stringify({ name: 'Cutting', durationMinutes: 30, priceInPaisas: 50000 }),
  })
}

export async function getServices() {
  return request('/barber/services');
}

// ─── Appointments ──────────────────────────────────────────────────────────
export async function getAppointments(params = {}) {
  const query = new URLSearchParams();
  if (params.date) query.append('date', params.date);
  if (params.barberId) query.append('barberId', params.barberId);
  if (params.clientId) query.append('clientId', params.clientId);
  if (params.status) query.append('status', params.status);

  const qs = query.toString();
  return request(`/barber/appointments${qs ? `?${qs}` : ''}`);
}

export async function getAppointmentById(id) {
  return request(`/barber/appointments/${id}`);
}

export async function createAppointment(data) {
  return request('/barber/appointments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateAppointmentStatus(id, status) {
  return request(`/barber/appointments/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

const visitsPath = '/school/barber/appointments'
export const listVisits = () => request(visitsPath)
export const getVisit = id => request(visitsPath + '/' + encodeURIComponent(id))
export const createVisit = data => request(visitsPath, {
  method: 'POST',
  body: JSON.stringify(data),
})
export const setVisitStatus = (id, status) => request(visitsPath + '/' + encodeURIComponent(id) + '/status', {
  method: 'PATCH',
  body: JSON.stringify({ status }),
})

// ─── Reports ───────────────────────────────────────────────────────────────
export async function getBarberReports(today = new Date()) {
  const [appointments, clients, services] = await Promise.all([getAppointments(), getClients(), getServices()]);
  const trend = Array.from({ length: 7 }, (_, i) => {
    const date = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + i));
    return { date, ...dailyCounts(appointments.filter(row => row.date === date)) };
  });
  return {
    trend,
    totalClients: clients.length,
    loyaltyMembersCount: clients.filter(client => client.loyaltyMember).length,
    topServices: services.filter(service => service.bookingsCount > 0)
      .sort((a, b) => b.bookingsCount - a.bookingsCount).slice(0, 5),
  };
}

