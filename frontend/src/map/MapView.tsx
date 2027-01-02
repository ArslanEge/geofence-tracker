import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import { MaplibreTerradrawControl } from '@watergis/maplibre-gl-terradraw';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@watergis/maplibre-gl-terradraw/dist/maplibre-gl-terradraw.css';
// MapLibre loads its worker from a file next to its own script. Vite can't
// see that file when bundling, so it would be missing from the build. The
// ?url import makes Vite copy it into the build and gives us its address.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

import { machineStatus } from '../lib/status';
import { useTheme } from '../lib/theme';
import { tintBaseMap } from './baseMap';
import { MAP_PALETTES, MAP_STYLES } from './mapColors';
import type {
  Device,
  Geofence,
  GeoJSONLineString,
  GeoJSONPolygon,
  TrackPoint,
} from '../lib/types';

maplibregl.setWorkerUrl(workerUrl);

const LABEL_FONT = ['Noto Sans Regular'];
const DEFAULT_CENTER: [number, number] = [13.405, 52.52];

export type DrawMode = 'polygon' | 'linestring';

export interface MapViewProps {
  geofences: Geofence[];
  devices: Device[];
  selectedDeviceId?: string | null;
  highlightFieldId?: string | null;
  // Fields as outlines only, without their green fill (e.g. while drawing).
  outlineFields?: boolean;
  showRoutes?: boolean;
  // A machine's past positions, drawn as a line; the map zooms to it.
  track?: TrackPoint[] | null;
  // A single position to mark, e.g. the replay position.
  replayPoint?: TrackPoint | null;
  // The name written next to it, as next to a live machine.
  replayLabel?: string;
  // The worked part of a field (coverage), drawn over the field.
  workedArea?: GeoJSON.Geometry | null;
  // A shape that was just drawn and is waiting to be named or saved.
  pendingShape?: GeoJSONPolygon | GeoJSONLineString | null;
  // While set, a click-to-draw tool is active on the map.
  drawMode?: DrawMode | null;
  onShapeDrawn?: (shape: GeoJSONPolygon | GeoJSONLineString) => void;
  onSelectDevice?: (id: string) => void;
  // Zoom to these things once they are first available.
  fitTo?: 'all' | 'selected' | 'none';
  className?: string;
  label?: string;
}

const SOURCES = {
  fields: 'fields',
  fieldLabels: 'field-labels',
  worked: 'worked',
  routes: 'routes',
  track: 'track',
  pending: 'pending',
  machines: 'machines',
  replay: 'replay',
} as const;

const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

function collectBounds(props: MapViewProps): maplibregl.LngLatBounds | null {
  const bounds = new maplibregl.LngLatBounds();
  let any = false;
  const add = (lng: number, lat: number) => {
    bounds.extend([lng, lat]);
    any = true;
  };
  const devices =
    props.fitTo === 'selected' && props.selectedDeviceId
      ? props.devices.filter((d) => d.id === props.selectedDeviceId)
      : props.devices;
  for (const d of devices) {
    if (d.last_lat !== null && d.last_lon !== null) add(d.last_lon, d.last_lat);
    d.route?.coordinates.forEach(([lng, lat]) => add(lng, lat));
  }
  // A machine that has no position or route yet: show the fields instead.
  if ((props.fitTo ?? 'all') === 'all' || !any) {
    for (const g of props.geofences) g.area.coordinates[0]?.forEach(([lng, lat]) => add(lng, lat));
  }
  return any ? bounds : null;
}

export default function MapView(props: MapViewProps) {
  // The map is built again when the theme changes: the base map and every
  // layer colour depend on it.
  const theme = useTheme();
  const colors = MAP_PALETTES[theme];
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const drawRef = useRef<MaplibreTerradrawControl | null>(null);
  const loadedRef = useRef(false);
  const fittedRef = useRef(false);

  // The map's event handlers are set up once; this ref lets them see the
  // latest props. Declared before the other effects, so it runs first.
  const propsRef = useRef(props);
  const themeRef = useRef(theme);
  useEffect(() => {
    propsRef.current = props;
    themeRef.current = theme;
  });

  function setData(id: string, data: GeoJSON.FeatureCollection) {
    (mapRef.current?.getSource(id) as GeoJSONSource | undefined)?.setData(data);
  }

  function syncFieldFill() {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    map.setLayoutProperty('fields-fill', 'visibility', propsRef.current.outlineFields ? 'none' : 'visible');
  }

  function syncFields() {
    if (!loadedRef.current) return;
    const { geofences, highlightFieldId } = propsRef.current;
    setData(SOURCES.fields, {
      type: 'FeatureCollection',
      features: geofences.map((g) => ({
        type: 'Feature',
        properties: { name: g.name, highlighted: g.id === highlightFieldId },
        geometry: g.area,
      })),
    });
    // One label per field at the middle of its corners. Labelling the
    // polygon itself repeats the name on every map tile it touches.
    setData(SOURCES.fieldLabels, {
      type: 'FeatureCollection',
      features: geofences.map((g) => {
        const ring = g.area.coordinates[0] ?? [];
        const corners = ring.length > 1 ? ring.slice(0, -1) : ring;
        const lng = corners.reduce((sum, c) => sum + c[0], 0) / (corners.length || 1);
        const lat = corners.reduce((sum, c) => sum + c[1], 0) / (corners.length || 1);
        return {
          type: 'Feature',
          properties: { name: g.name },
          geometry: { type: 'Point', coordinates: [lng, lat] },
        };
      }),
    });
  }

  function syncWorked() {
    if (!loadedRef.current) return;
    const area = propsRef.current.workedArea;
    setData(SOURCES.worked, {
      type: 'FeatureCollection',
      features: area ? [{ type: 'Feature', properties: {}, geometry: area }] : [],
    });
  }

  function syncMachines() {
    if (!loadedRef.current) return;
    const { devices, selectedDeviceId, showRoutes = true } = propsRef.current;
    setData(SOURCES.routes, {
      type: 'FeatureCollection',
      features: showRoutes
        ? devices
            .filter((d) => d.route !== null)
            .map((d) => ({
              type: 'Feature',
              properties: { selected: d.id === selectedDeviceId },
              geometry: d.route as GeoJSONLineString,
            }))
        : [],
    });
    setData(SOURCES.machines, {
      type: 'FeatureCollection',
      features: devices
        .filter((d) => d.last_lat !== null && d.last_lon !== null)
        .map((d) => ({
          type: 'Feature',
          properties: {
            id: d.id,
            name: d.name,
            color: MAP_PALETTES[themeRef.current].status[machineStatus(d)],
            selected: d.id === selectedDeviceId,
          },
          geometry: { type: 'Point', coordinates: [d.last_lon as number, d.last_lat as number] },
        })),
    });
  }

  function syncTrack(zoom: boolean) {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const points = propsRef.current.track ?? [];
    setData(SOURCES.track, {
      type: 'FeatureCollection',
      features:
        points.length < 2
          ? []
          : [
              {
                type: 'Feature',
                properties: {},
                geometry: { type: 'LineString', coordinates: points.map((p) => [p.lon, p.lat]) },
              },
            ],
    });
    if (zoom && points.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      points.forEach((p) => bounds.extend([p.lon, p.lat]));
      map.fitBounds(bounds, { padding: 60, maxZoom: 17, duration: 0 });
    }
  }

  function syncReplay() {
    if (!loadedRef.current) return;
    const point = propsRef.current.replayPoint;
    setData(SOURCES.replay, {
      type: 'FeatureCollection',
      features: point
        ? [
            {
              type: 'Feature',
              properties: { name: propsRef.current.replayLabel ?? '' },
              geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
            },
          ]
        : [],
    });
  }

  function syncPending() {
    if (!loadedRef.current) return;
    const shape = propsRef.current.pendingShape;
    setData(SOURCES.pending, {
      type: 'FeatureCollection',
      features: shape ? [{ type: 'Feature', properties: {}, geometry: shape }] : [],
    });
  }

  function fitOnce() {
    const map = mapRef.current;
    const { fitTo = 'all' } = propsRef.current;
    if (!map || !loadedRef.current || fittedRef.current || fitTo === 'none') return;
    const bounds = collectBounds(propsRef.current);
    if (!bounds) return;
    fittedRef.current = true;
    map.fitBounds(bounds, { padding: 60, maxZoom: 16, duration: 0 });
  }

  function syncDrawMode() {
    const draw = drawRef.current;
    if (!draw || !loadedRef.current) return;
    const terraDraw = draw.getTerraDrawInstance();
    const mode = propsRef.current.drawMode;
    if (mode) {
      // Terra Draw only starts itself on the map's load event, which has
      // already passed here; start it before giving it a mode.
      draw.activate();
      terraDraw?.setMode(mode);
    } else if (terraDraw?.enabled) {
      // Drop any half-drawn shape and go back to plain map interaction.
      terraDraw.clear();
      draw.resetActiveMode();
    }
  }

  // Create the map once on mount.
  useEffect(() => {
    if (!containerRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: MAP_STYLES[theme],
      center: DEFAULT_CENTER,
      zoom: 11,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    // Full screen takes the whole frame, so the legend and banners go along.
    const frame = containerRef.current.closest<HTMLElement>('[data-map-frame]') ?? undefined;
    map.addControl(new maplibregl.FullscreenControl({ container: frame }), 'top-right');

    map.on('load', () => {
      // Start with the map credits folded into their (i) button; they open
      // on click. MapLibre opens them on wide maps until the first drag.
      const credits = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
      credits?.classList.remove('maplibregl-compact-show');
      credits?.removeAttribute('open');

      if (colors.base) tintBaseMap(map, colors.base);
      for (const id of Object.values(SOURCES)) map.addSource(id, { type: 'geojson', data: EMPTY });

      map.addLayer({
        id: 'fields-fill',
        type: 'fill',
        source: SOURCES.fields,
        paint: {
          'fill-color': colors.field,
          'fill-opacity': ['case', ['get', 'highlighted'], colors.fieldHighlightOpacity, colors.fieldOpacity],
        },
      });
      map.addLayer({
        id: 'worked-fill',
        type: 'fill',
        source: SOURCES.worked,
        paint: { 'fill-color': colors.worked, 'fill-opacity': 0.55 },
      });
      map.addLayer({
        id: 'fields-outline',
        type: 'line',
        source: SOURCES.fields,
        layout: { 'line-join': 'round' },
        paint: { 'line-color': colors.fieldLine, 'line-width': ['case', ['get', 'highlighted'], 3, 2] },
      });
      map.addLayer({
        id: 'fields-label',
        type: 'symbol',
        source: SOURCES.fieldLabels,
        layout: { 'text-field': ['get', 'name'], 'text-font': LABEL_FONT, 'text-size': 12 },
        paint: { 'text-color': colors.fieldLabel, 'text-halo-color': colors.outline, 'text-halo-width': 1.5 },
      });

      map.addLayer({
        id: 'routes-line',
        type: 'line',
        source: SOURCES.routes,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': colors.route,
          'line-width': ['case', ['get', 'selected'], 3.5, 2],
          'line-opacity': ['case', ['get', 'selected'], 1, 0.6],
          'line-dasharray': [2, 1.5],
        },
      });

      map.addLayer({
        id: 'pending-fill',
        type: 'fill',
        source: SOURCES.pending,
        filter: ['==', ['geometry-type'], 'Polygon'],
        paint: { 'fill-color': colors.field, 'fill-opacity': colors.fieldHighlightOpacity },
      });
      map.addLayer({
        id: 'pending-line',
        type: 'line',
        source: SOURCES.pending,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': colors.fieldLine, 'line-width': 2.5, 'line-dasharray': [2, 1.5] },
      });

      map.addLayer({
        id: 'track-line',
        type: 'line',
        source: SOURCES.track,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': colors.track, 'line-width': 3.5, 'line-opacity': 0.85 },
      });

      map.addLayer({
        id: 'machines-halo',
        type: 'circle',
        source: SOURCES.machines,
        filter: ['get', 'selected'],
        paint: { 'circle-radius': 15, 'circle-color': ['get', 'color'], 'circle-opacity': 0.2 },
      });
      map.addLayer({
        id: 'machines-circle',
        type: 'circle',
        source: SOURCES.machines,
        paint: {
          'circle-radius': ['case', ['get', 'selected'], 8, 6.5],
          'circle-color': ['get', 'color'],
          'circle-stroke-color': colors.outline,
          'circle-stroke-width': 2.5,
        },
      });
      map.addLayer({
        id: 'machines-label',
        type: 'symbol',
        source: SOURCES.machines,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': LABEL_FONT,
          'text-size': 12,
          'text-anchor': 'left',
          'text-offset': [1, 0],
          'text-optional': true,
        },
        paint: { 'text-color': colors.label, 'text-halo-color': colors.outline, 'text-halo-width': 2 },
      });

      // The replay position looks like a live machine: on History the live
      // marker is hidden, so there is only one machine on the map.
      map.addLayer({
        id: 'replay-circle',
        type: 'circle',
        source: SOURCES.replay,
        paint: {
          'circle-radius': 6.5,
          'circle-color': colors.status.working,
          'circle-stroke-color': colors.outline,
          'circle-stroke-width': 2.5,
        },
      });
      map.addLayer({
        id: 'replay-label',
        type: 'symbol',
        source: SOURCES.replay,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': LABEL_FONT,
          'text-size': 12,
          'text-anchor': 'left',
          'text-offset': [1, 0],
          'text-optional': true,
        },
        paint: { 'text-color': colors.label, 'text-halo-color': colors.outline, 'text-halo-width': 2 },
      });

      map.on('click', 'machines-circle', (e: MapLayerMouseEvent) => {
        const id = e.features?.[0]?.properties?.id;
        if (typeof id === 'string') propsRef.current.onSelectDevice?.(id);
      });
      map.on('mouseenter', 'machines-circle', () => {
        if (propsRef.current.onSelectDevice) map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'machines-circle', () => {
        map.getCanvas().style.cursor = '';
      });

      // Drawing runs through Terra Draw. Its own toolbar is hidden (see
      // index.css); pages switch modes through the drawMode prop instead.
      const draw = new MaplibreTerradrawControl({
        modes: ['render', 'polygon', 'linestring'],
        open: false,
      });
      map.addControl(draw, 'top-left');
      drawRef.current = draw;
      const terraDraw = draw.getTerraDrawInstance();
      terraDraw?.on('finish', (id: string | number, context: { action: string }) => {
        if (context.action !== 'draw') return;
        const feature = terraDraw.getSnapshotFeature(id);
        terraDraw.removeFeatures([id]);
        const type = feature?.geometry.type;
        if (type === 'Polygon' || type === 'LineString') {
          propsRef.current.onShapeDrawn?.(feature?.geometry as GeoJSONPolygon | GeoJSONLineString);
        }
      });

      loadedRef.current = true;
      syncFields();
      syncWorked();
      syncMachines();
      syncTrack(true);
      syncReplay();
      syncPending();
      syncFieldFill();
      syncDrawMode();
      fitOnce();
    });

    return () => {
      map.remove();
      mapRef.current = null;
      drawRef.current = null;
      loadedRef.current = false;
      fittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme]);

  useEffect(() => {
    syncFields();
    fitOnce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.geofences, props.highlightFieldId]);

  useEffect(() => {
    syncFieldFill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.outlineFields]);

  useEffect(() => {
    syncWorked();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.workedArea]);

  useEffect(() => {
    syncMachines();
    fitOnce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.devices, props.selectedDeviceId, props.showRoutes]);

  useEffect(() => {
    syncTrack(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.track]);

  useEffect(() => {
    syncReplay();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.replayPoint, props.replayLabel]);

  useEffect(() => {
    syncPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.pendingShape]);

  useEffect(() => {
    syncDrawMode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.drawMode]);

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={props.label ?? 'Map'}
      className={`geofence-map h-full w-full ${props.className ?? ''}`}
    />
  );
}
