export interface Device {
  id: string;
  user_id: string;
  name: string;
  created_at: string;
}

// Minimal GeoJSON polygon type - just enough for what Terra Draw and our
// backend exchange. Coordinates are [lng, lat] pairs, one ring per ring.
export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

export interface Geofence {
  id: string;
  user_id: string;
  name: string;
  area: GeoJSONPolygon;
  created_at: string;
}
