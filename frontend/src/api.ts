import { API_BASE_URL } from './config';
import type { Device, Geofence, GeoJSONPolygon } from './types';

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed with status ${res.status}`);
  }
  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

export async function register(email: string, password: string): Promise<{ token: string }> {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle(res);
}

export async function login(email: string, password: string): Promise<{ token: string }> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return handle(res);
}

export async function listDevices(token: string): Promise<Device[]> {
  const res = await fetch(`${API_BASE_URL}/devices`, { headers: authHeaders(token) });
  return handle(res);
}

export async function createDevice(token: string, name: string): Promise<Device> {
  const res = await fetch(`${API_BASE_URL}/devices`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ name }),
  });
  return handle(res);
}

export async function deleteDevice(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/devices/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return handle(res);
}

export async function listGeofences(token: string): Promise<Geofence[]> {
  const res = await fetch(`${API_BASE_URL}/geofences`, { headers: authHeaders(token) });
  return handle(res);
}

export async function createGeofence(
  token: string,
  name: string,
  area: GeoJSONPolygon,
): Promise<Geofence> {
  const res = await fetch(`${API_BASE_URL}/geofences`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ name, area }),
  });
  return handle(res);
}

export async function deleteGeofence(token: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/geofences/${id}`, {
    method: 'DELETE',
    headers: authHeaders(token),
  });
  return handle(res);
}
