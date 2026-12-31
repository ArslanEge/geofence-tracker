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
