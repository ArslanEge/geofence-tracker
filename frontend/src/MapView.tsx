import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import { MaplibreTerradrawControl } from '@watergis/maplibre-gl-terradraw';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@watergis/maplibre-gl-terradraw/dist/maplibre-gl-terradraw.css';
// MapLibre loads its worker from a file next to its own script. Vite can't
// see that file when bundling, so it would be missing from the build. The
// ?url import makes Vite copy it into the build and gives us its address.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import type { Device, Geofence, GeoJSONLineString, GeoJSONPolygon, TrackPoint } from './types';

maplibregl.setWorkerUrl(workerUrl);

interface MapViewProps {
  geofences: Geofence[];
  devices: Device[];
  selectedDeviceId: string | null;
  // A device's past positions to draw, or null for none.
  track: TrackPoint[] | null;
  onPolygonDrawn: (area: GeoJSONPolygon) => void;
  onRouteDrawn: (route: GeoJSONLineString) => void;
}

const GEOFENCES_SOURCE_ID = 'geofences';
const ROUTES_SOURCE_ID = 'routes';
const POSITIONS_SOURCE_ID = 'positions';
const TRACK_SOURCE_ID = 'track';

export default function MapView({
  geofences,
  devices,
  selectedDeviceId,
  track,
  onPolygonDrawn,
  onRouteDrawn,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const loadedRef = useRef(false);

  // Refs so the map's event handlers (set up once, below) always see the
  // latest props without needing to be re-created on every render.
  const propsRef = useRef({ geofences, devices, selectedDeviceId, track, onPolygonDrawn, onRouteDrawn });
  // Declared before the other effects, so it runs first after each render.
  useEffect(() => {
    propsRef.current = { geofences, devices, selectedDeviceId, track, onPolygonDrawn, onRouteDrawn };
  });

  function setSourceData(id: string, features: GeoJSON.Feature[]) {
    const source = mapRef.current?.getSource(id) as GeoJSONSource | undefined;
    source?.setData({ type: 'FeatureCollection', features });
  }

  function syncGeofences() {
    if (!mapRef.current || !loadedRef.current) return;
    setSourceData(
      GEOFENCES_SOURCE_ID,
      propsRef.current.geofences.map((g) => ({
        type: 'Feature',
        properties: { name: g.name },
        geometry: g.area,
      })),
    );
  }

  // Draws the track and zooms the map to it.
  function syncTrack() {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const points = propsRef.current.track ?? [];

    setSourceData(
      TRACK_SOURCE_ID,
      points.length < 2
        ? []
        : [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'LineString', coordinates: points.map((p) => [p.lon, p.lat]) },
            },
          ],
    );

    if (points.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      points.forEach((p) => bounds.extend([p.lon, p.lat]));
      map.fitBounds(bounds, { padding: 60, maxZoom: 17 });
    }
  }

  // Runs on every live position update, so it only touches the two
  // device-related sources.
  function syncDevices() {
    if (!mapRef.current || !loadedRef.current) return;
    const { devices, selectedDeviceId } = propsRef.current;

    setSourceData(
      ROUTES_SOURCE_ID,
      devices
        .filter((d) => d.route !== null)
        .map((d) => ({
          type: 'Feature',
          properties: { name: d.name, selected: d.id === selectedDeviceId },
          geometry: d.route as GeoJSONLineString,
        })),
    );

    setSourceData(
      POSITIONS_SOURCE_ID,
      devices
        .filter((d) => d.last_lat !== null && d.last_lon !== null)
        .map((d) => ({
          type: 'Feature',
          properties: { name: d.name, selected: d.id === selectedDeviceId },
          geometry: { type: 'Point', coordinates: [d.last_lon as number, d.last_lat as number] },
        })),
    );
  }

  // Create the map once on mount.
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [13.405, 52.52],
      zoom: 11,
    });
    mapRef.current = map;

    map.on('load', () => {
      const empty: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

      map.addSource(GEOFENCES_SOURCE_ID, { type: 'geojson', data: empty });
      map.addLayer({
        id: 'geofences-fill',
        type: 'fill',
        source: GEOFENCES_SOURCE_ID,
        paint: { 'fill-color': '#2563eb', 'fill-opacity': 0.2 },
      });
      map.addLayer({
        id: 'geofences-outline',
        type: 'line',
        source: GEOFENCES_SOURCE_ID,
        paint: { 'line-color': '#2563eb', 'line-width': 2 },
      });

      // Device routes: the selected device's route is highlighted.
      map.addSource(ROUTES_SOURCE_ID, { type: 'geojson', data: empty });
      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: ROUTES_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': ['case', ['get', 'selected'], '#ea580c', '#6b7280'],
          'line-width': ['case', ['get', 'selected'], 4, 2],
          'line-dasharray': [2, 1],
        },
      });

      // A device's past track (drawn below the live positions).
      map.addSource(TRACK_SOURCE_ID, { type: 'geojson', data: empty });
      map.addLayer({
        id: 'track-line',
        type: 'line',
        source: TRACK_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#7c3aed', 'line-width': 4, 'line-opacity': 0.8 },
      });

      // Last known device positions.
      map.addSource(POSITIONS_SOURCE_ID, { type: 'geojson', data: empty });
      map.addLayer({
        id: 'positions-circle',
        type: 'circle',
        source: POSITIONS_SOURCE_ID,
        paint: {
          'circle-radius': ['case', ['get', 'selected'], 8, 6],
          'circle-color': ['case', ['get', 'selected'], '#ea580c', '#16a34a'],
          'circle-stroke-color': '#ffffff',
          'circle-stroke-width': 2,
        },
      });

      loadedRef.current = true;
      syncGeofences();
      syncDevices();
      syncTrack();

      const drawControl = new MaplibreTerradrawControl({
        modes: ['polygon', 'linestring', 'select', 'delete'],
      });
      map.addControl(drawControl, 'top-left');

      const terraDraw = drawControl.getTerraDrawInstance();
      terraDraw?.on('finish', (id: string | number, context: { action: string }) => {
        if (context.action !== 'draw') return;

        const feature = terraDraw.getSnapshotFeature(id);
        if (!feature) return;

        if (feature.geometry.type === 'Polygon') {
          propsRef.current.onPolygonDrawn(feature.geometry as GeoJSONPolygon);
        } else if (feature.geometry.type === 'LineString') {
          propsRef.current.onRouteDrawn(feature.geometry as GeoJSONLineString);
        } else {
          return;
        }
        // The backend is the source of truth once saved; remove the local
        // draft so it isn't drawn twice.
        terraDraw.removeFeatures([id]);
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    syncGeofences();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geofences]);

  useEffect(() => {
    syncDevices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [devices, selectedDeviceId]);

  useEffect(() => {
    syncTrack();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
