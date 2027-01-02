import { API_BASE_URL } from './config';
import type {
  ActivityEntry,
  Alarm,
  CoverageList,
  DailyReport,
  Device,
  FieldActivity,
  FieldCoverage,
  FieldRules,
  GeoJSONLineString,
  GeoJSONPolygon,
  Geofence,
  MachineChanges,
  MachineCoverage,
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

export async function updateDevice(token: string, id: string, changes: MachineChanges): Promise<Device> {
  const res = await fetch(`${API_BASE_URL}/devices/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(changes),
  });
  return handle(res);
}

export async function setFieldRules(token: string, id: string, rules: FieldRules): Promise<Geofence> {
  const res = await fetch(`${API_BASE_URL}/geofences/${id}/rules`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify(rules),
  });
  return handle(res);
}

// The statistics endpoints take ?since=&until= (RFC 3339).
export interface Range {
  since: Date;
  until: Date;
}

function rangeParams(range: Range, extra: Record<string, string> = {}): string {
  return new URLSearchParams({
    since: range.since.toISOString(),
    until: range.until.toISOString(),
    ...extra,
  }).toString();
}

export async function getCoverage(token: string, range: Range): Promise<CoverageList> {
  const res = await fetch(`${API_BASE_URL}/geofences/coverage?${rangeParams(range)}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}

export async function getMachineCoverage(token: string, id: string, range: Range): Promise<MachineCoverage> {
  const res = await fetch(`${API_BASE_URL}/devices/${id}/coverage?${rangeParams(range)}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}

export async function getFieldCoverage(token: string, id: string, range: Range): Promise<FieldCoverage> {
  const res = await fetch(`${API_BASE_URL}/geofences/${id}/coverage?${rangeParams(range)}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}

export async function getFieldActivity(token: string, id: string, range: Range): Promise<FieldActivity> {
  const res = await fetch(`${API_BASE_URL}/geofences/${id}/activity?${rangeParams(range)}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}

export async function getDailyReport(token: string, range: Range): Promise<DailyReport> {
  const res = await fetch(`${API_BASE_URL}/reports/daily?${rangeParams(range)}`, {
    headers: authHeaders(token),
  });
  return handle(res);
}

// The same report as a CSV file. It needs the Authorization header, so it
// is fetched here and handed to the browser as a download afterwards.
export async function getDailyReportCsv(token: string, range: Range): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}/reports/daily?${rangeParams(range, { format: 'csv' })}`, {
    headers: authHeaders(token),
  });
  if (!res.ok) await handle(res);
  return res.blob();
}

// Newest first; pass the oldest occurred_at seen so far as "before" to
// load the next page.
export async function listActivity(token: string, limit: number, before?: string): Promise<ActivityEntry[]> {
  const params = new URLSearchParams({ limit: String(limit) });
  if (before) params.set('before', before);
  const res = await fetch(`${API_BASE_URL}/activity?${params}`, { headers: authHeaders(token) });
  return handle(res);
}
