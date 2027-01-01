import { API_BASE_URL } from './config';
import type {
  Alarm,
  Device,
  Geofence,
  GeoJSONLineString,
  GeoJSONPolygon,
  SimAction,
  Track,
} from './types';

function authHeaders(token: string): HeadersInit {
  return { Authorization: `Bearer ${token}` };
}

// ApiError keeps the HTTP status so callers can react to it (e.g. a 401
// means the token expired and the user must sign in again).
export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.error ?? `Request failed with status ${res.status}`);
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

export async function setDeviceRoute(
  token: string,
  id: string,
  route: GeoJSONLineString,
): Promise<Device> {
  const res = await fetch(`${API_BASE_URL}/devices/${id}/route`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ route }),
  });
  return handle(res);
}

export async function controlSimulation(
  token: string,
  id: string,
  action: SimAction,
): Promise<Device> {
  const res = await fetch(`${API_BASE_URL}/devices/${id}/simulation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ action }),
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

export async function listAlarms(token: string, limit = 50): Promise<Alarm[]> {
  const res = await fetch(`${API_BASE_URL}/alarms?limit=${limit}`, { headers: authHeaders(token) });
  return handle(res);
}

// Fetches a device's track between from and to (Date objects, sent as
// RFC 3339 / ISO 8601 times).
export async function getTrack(token: string, deviceId: string, from: Date, to: Date): Promise<Track> {
  const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() });
  const res = await fetch(`${API_BASE_URL}/devices/${deviceId}/history?${params}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}
