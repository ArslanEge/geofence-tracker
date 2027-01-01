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
}

export interface Geofence {
  id: string;
  user_id: string;
  name: string;
  area: GeoJSONPolygon;
  created_at: string;
}

export type AlarmKind = 'enter' | 'exit';

// A device crossing one of the user's geofences.
export interface Alarm {
  id: string;
  user_id: string;
  device_id: string;
  device_name: string;
  geofence_id: string;
  geofence_name: string;
  kind: AlarmKind;
  lat: number;
  lon: number;
  occurred_at: string;
}

export interface TrackPoint {
  lat: number;
  lon: number;
  timestamp: string;
}

// A device's past positions between two times.
export interface Track {
  device_id: string;
  from: string;
  to: string;
  points: TrackPoint[];
}
