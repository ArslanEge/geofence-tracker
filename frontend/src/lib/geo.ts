import type { Device, Geofence, GeoJSONLineString, GeoJSONPolygon } from './types';

// Ray casting on one ring. Coordinates are [lng, lat]; fields are small
// enough that treating them as flat is exact for this test.
function insideRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (crosses) inside = !inside;
  }
  return inside;
}

export function pointInPolygon(lng: number, lat: number, polygon: GeoJSONPolygon): boolean {
  const [outer, ...holes] = polygon.coordinates;
  if (!outer || !insideRing(lng, lat, outer)) return false;
  return !holes.some((hole) => insideRing(lng, lat, hole));
}

// The fields a machine's last reported position is inside.
export function fieldsContaining(device: Device, geofences: Geofence[]): Geofence[] {
  if (device.last_lat === null || device.last_lon === null) return [];
  const { last_lat: lat, last_lon: lng } = device;
  return geofences.filter((g) => pointInPolygon(lng, lat, g.area));
}

// Machines whose last reported position is inside the field.
export function machinesInside(field: Geofence, devices: Device[]): Device[] {
  return devices.filter(
    (d) =>
      d.last_lat !== null && d.last_lon !== null && pointInPolygon(d.last_lon, d.last_lat, field.area),
  );
}

const EARTH_RADIUS_M = 6_371_000;

// Great-circle distance between two [lng, lat] points, in metres.
function haversineM([lng1, lat1]: number[], [lng2, lat2]: number[]): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

// The length of a route (one way), in metres.
export function routeLengthM(route: GeoJSONLineString): number {
  let total = 0;
  for (let i = 1; i < route.coordinates.length; i++) total += haversineM(route.coordinates[i - 1], route.coordinates[i]);
  return total;
}

// Where a machine is now, as the app can honestly tell: nowhere yet, in
// some fields (or none), or unknown because its signal is lost — then only
// the fields of its last position are known.
export type FieldNow =
  | { kind: 'no_position' }
  | { kind: 'in'; fields: Geofence[] }
  | { kind: 'unknown'; lastFields: Geofence[] };

export function fieldNow(device: Device, geofences: Geofence[]): FieldNow {
  if (device.last_lat === null || device.last_lon === null) return { kind: 'no_position' };
  const fields = fieldsContaining(device, geofences);
  return device.status === 'no_signal' ? { kind: 'unknown', lastFields: fields } : { kind: 'in', fields };
}
