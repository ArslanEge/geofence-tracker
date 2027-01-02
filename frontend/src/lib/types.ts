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
  // How fast the simulator drives it along its route.
  sim_speed_kmh: number;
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
  // Rules; null when the field has none.
  speed_limit_kmh: number | null;
  max_stay_minutes: number | null;
  area_ha: number;
  // Counted when the list was loaded; the pages work it out live from the
  // machines' positions instead.
  machines_inside: number;
}

export interface FieldRules {
  speed_limit_kmh: number | null;
  max_stay_minutes: number | null;
}

// A time range as the statistics endpoints echo it back.
export interface TimeRange {
  since: string;
  until: string;
}

// How much of a field the machines worked in a time range.
export interface Coverage {
  geofence_id: string;
  area_ha: number;
  worked_ha: number;
  // The worked part of the field; only in the single-field response.
  worked_area?: GeoJSON.Geometry;
}

export interface CoverageList extends TimeRange {
  fields: Coverage[];
}

export interface FieldCoverage extends TimeRange, Coverage {}

// The field ground one machine worked; no worked_area when it worked none.
export interface MachineCoverage extends TimeRange {
  worked_ha: number;
  worked_area?: GeoJSON.Geometry;
}

// One stay of a machine in a field; exited_at is null while it is inside.
export interface Visit {
  device_id: string;
  device_name: string;
  geofence_id: string;
  geofence_name: string;
  entered_at: string;
  exited_at: string | null;
}

export interface MachineTime {
  device_id: string;
  device_name: string;
  visits: number;
  time_inside_s: number;
}

// Machine-minutes spent in the field in the hour that starts at "start".
export interface HourSlot {
  start: string;
  machine_minutes: number;
}

export interface FieldActivity extends TimeRange {
  visits: Visit[];
  machines: MachineTime[];
  hourly: HourSlot[];
}

// One machine's line in the daily report.
export interface ReportRow {
  device_id: string;
  device_name: string;
  kind: MachineKind;
  positions: number;
  distance_m: number;
  moving_s: number;
  max_speed_kmh: number | null;
  avg_moving_speed_kmh: number | null;
  time_in_fields_s: number;
  fields_visited: number;
  alerts: number;
  rule_breaks: number;
}

export interface DailyReport extends TimeRange {
  machines: ReportRow[];
}

export type ActivityAction =
  | 'machine_added'
  | 'machine_updated'
  | 'machine_deleted'
  | 'route_set'
  | 'simulation_started'
  | 'simulation_paused'
  | 'simulation_stopped'
  | 'field_added'
  | 'field_deleted'
  | 'field_rules_changed';

// One line of the activity log. Names are copied in when it is written,
// so the line still reads right after the machine or field is deleted.
export interface ActivityEntry {
  id: number;
  action: ActivityAction;
  subject_type: 'machine' | 'field';
  subject_id: string | null;
  subject_name: string;
  detail: string;
  occurred_at: string;
}

export interface MachineChanges {
  name?: string;
  kind?: MachineKind;
  working_width_m?: number;
  sim_speed_kmh?: number;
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
