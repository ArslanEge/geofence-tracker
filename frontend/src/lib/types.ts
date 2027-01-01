// Minimal GeoJSON types - just enough for what Terra Draw and our backend
// exchange. Coordinates are [lng, lat] pairs.
export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface GeoJSONLineString {
  type: 'LineString';
  coordinates: number[][];
}

export type SimStatus = 'stopped' | 'running' | 'paused';
export type SimAction = 'start' | 'pause' | 'stop';

// Worked out by the backend; "no_signal" means a running machine has not
// reported for more than 30 seconds.
export type DeviceStatus = 'working' | 'paused' | 'stopped' | 'no_signal';

export type MachineKind = 'tractor' | 'harvester' | 'sprayer' | 'seeder' | 'mower' | 'drone' | 'other';

export interface Device {
  id: string;
  user_id: string;
  name: string;
  // The path the simulated device drives along; null until one is drawn.
  route: GeoJSONLineString | null;
  sim_status: SimStatus;
  // Last position reported over MQTT telemetry; null until the first report.
  last_lat: number | null;
  last_lon: number | null;
  last_seen_at: string | null;
  created_at: string;
  kind: MachineKind;
  working_width_m: number;
  // Speed and direction between the last two positions (0 = north).
  last_speed_kmh: number | null;
  last_heading_deg: number | null;
  // How far along its route the machine is, 0 to 1.
  route_progress: number | null;
  status: DeviceStatus;
}

export interface Geofence {
  id: string;
  user_id: string;
  name: string;
  area: GeoJSONPolygon;
  created_at: string;
}

export type AlarmKind = 'enter' | 'exit' | 'speed' | 'max_stay' | 'no_signal';

// An alert about one of the user's machines. A no-signal alert has no field.
export interface Alarm {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string;
  geofence_id: string | null;
  geofence_name: string | null;
  kind: AlarmKind;
  // km/h for "speed", minutes inside for "max_stay", seconds since the
  // last position for "no_signal"; null otherwise.
  value: number | null;
  lat: number;
  lon: number;
  occurred_at: string;
  reviewed_at: string | null;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  timestamp: string;
  speed_kmh?: number | null;
}

// A device's past positions between two times.
export interface Track {
  device_id: string;
  from: string;
  to: string;
  points: TrackPoint[];
}
