import type { Device, Geofence, GeoJSONPolygon } from './types';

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
