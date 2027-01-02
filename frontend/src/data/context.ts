import { createContext, useContext } from 'react';
import type { ConnectionState } from '../lib/realtime';
import type {
  Alarm,
  Device,
  FieldRules,
  Geofence,
  GeoJSONLineString,
  GeoJSONPolygon,
  MachineChanges,
  SimAction,
  Track,
} from '../lib/types';

// Everything the signed-in pages share: the user's machines, fields and
// alerts, kept up to date over the WebSocket, plus the actions that change
// them. Each action resolves to true when it worked; on failure it sets
// `error` and resolves to false.
export interface AppData {
  token: string;
  email: string | null;
  devices: Device[];
  geofences: Geofence[];
  alarms: Alarm[];
  // True when the alert list was cut at the API's limit, so older alerts
  // exist that are not loaded.
  alarmsTruncated: boolean;
  loaded: boolean;
  connection: ConnectionState;
  error: string | null;
  // The newest alert that arrived live, shown as a toast for a few seconds.
  latestAlarm: Alarm | null;
  clearError: () => void;
  dismissLatestAlarm: () => void;
  logout: () => void;
  createDevice: (name: string) => Promise<Device | null>;
  deleteDevice: (id: string) => Promise<boolean>;
  setRoute: (id: string, route: GeoJSONLineString) => Promise<boolean>;
  simulate: (id: string, action: SimAction) => Promise<boolean>;
  createGeofence: (name: string, area: GeoJSONPolygon) => Promise<Geofence | null>;
  deleteGeofence: (id: string) => Promise<boolean>;
  loadTrack: (deviceId: string, from: Date, to: Date) => Promise<Track | null>;
  updateDevice: (id: string, changes: MachineChanges) => Promise<Device | null>;
  setFieldRules: (id: string, rules: FieldRules) => Promise<Geofence | null>;
  // Shows an error from a request a page made itself (see useFetch).
  reportError: (err: unknown, fallback: string) => void;
}

export const AppDataContext = createContext<AppData | null>(null);

export function useAppData(): AppData {
  const value = useContext(AppDataContext);
  if (!value) throw new Error('useAppData must be used inside AppDataProvider');
  return value;
}
