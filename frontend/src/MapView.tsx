import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, GeoJSONSource } from 'maplibre-gl';
import { MaplibreTerradrawControl } from '@watergis/maplibre-gl-terradraw';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@watergis/maplibre-gl-terradraw/dist/maplibre-gl-terradraw.css';
import type { Geofence, GeoJSONPolygon } from './types';

interface MapViewProps {
  geofences: Geofence[];
  onPolygonDrawn: (area: GeoJSONPolygon) => void;
}

const GEOFENCES_SOURCE_ID = 'geofences';

export default function MapView({ geofences, onPolygonDrawn }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const loadedRef = useRef(false);

  // Refs so the map's event handlers (set up once, below) always see the
  // latest props/state without needing to be re-created on every render.
  const geofencesRef = useRef(geofences);
  geofencesRef.current = geofences;
  const onPolygonDrawnRef = useRef(onPolygonDrawn);
  onPolygonDrawnRef.current = onPolygonDrawn;

  function syncGeofenceSource() {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;

    const source = map.getSource(GEOFENCES_SOURCE_ID) as GeoJSONSource | undefined;
    source?.setData({
      type: 'FeatureCollection',
      features: geofencesRef.current.map((g) => ({
        type: 'Feature',
        properties: { name: g.name },
        geometry: g.area,
      })),
    });
  }

  // Create the map once on mount.
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: 'https://tiles.openfreemap.org/styles/liberty',
      center: [0, 20],
      zoom: 2,
    });
    mapRef.current = map;

    map.on('load', () => {
      map.addSource(GEOFENCES_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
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

      loadedRef.current = true;
      syncGeofenceSource();

      const drawControl = new MaplibreTerradrawControl({
        modes: ['polygon', 'select', 'delete'],
      });
      map.addControl(drawControl, 'top-left');

      const terraDraw = drawControl.getTerraDrawInstance();
      terraDraw?.on('finish', (id: string | number, context: { action: string }) => {
        if (context.action !== 'draw') return;

        const feature = terraDraw.getSnapshotFeature(id);
        if (feature && feature.geometry.type === 'Polygon') {
          onPolygonDrawnRef.current(feature.geometry as GeoJSONPolygon);
          // The backend is the source of truth once saved; remove the local
          // draft so it isn't shown twice while the save request is in flight.
          terraDraw.removeFeatures([id]);
        }
      });
    });

    return () => {
      map.remove();
      mapRef.current = null;
      loadedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Whenever the saved geofence list changes (new one added, one deleted),
  // redraw the "geofences" layer on the map.
  useEffect(() => {
    syncGeofenceSource();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geofences]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
