import type { Map as MapLibreMap } from 'maplibre-gl';

// Colours for the OpenFreeMap dark base map. Its own colours are near
// black, so fields and machines sank into it; these follow the app's theme.
export interface BaseMapColors {
  background: string;
  land: string;
  water: string;
  building: string;
  road: string;
  roadCasing: string;
  label: string;
}

type PaintProperty = Parameters<MapLibreMap['setPaintProperty']>[1];

function paint(map: MapLibreMap, layer: string, property: PaintProperty, value: string) {
  try {
    map.setPaintProperty(layer, property, value);
  } catch {
    // The layer does not have this property; leave it as the style drew it.
  }
}

// Repaints the base map's layers by what they show, matched by layer id.
export function tintBaseMap(map: MapLibreMap, c: BaseMapColors) {
  for (const layer of map.getStyle().layers) {
    const { id, type } = layer;
    if (id === 'background') {
      paint(map, id, 'background-color', c.background);
    } else if (type === 'symbol') {
      paint(map, id, 'text-color', c.label);
      paint(map, id, 'text-halo-color', c.background);
    } else if (id.startsWith('water')) {
      paint(map, id, type === 'line' ? 'line-color' : 'fill-color', c.water);
    } else if (id.startsWith('landcover') || id.startsWith('landuse')) {
      paint(map, id, 'fill-color', c.land);
    } else if (id.startsWith('building')) {
      paint(map, id, 'fill-color', c.building);
      paint(map, id, 'fill-outline-color', c.roadCasing);
    } else if (id.endsWith('dashline')) {
      paint(map, id, 'line-color', c.background);
    } else if (id.includes('casing') || id.startsWith('railway') || id.startsWith('boundary')) {
      paint(map, id, 'line-color', c.roadCasing);
    } else if (type === 'line') {
      paint(map, id, 'line-color', c.road);
    } else if (type === 'fill') {
      paint(map, id, 'fill-color', c.road);
    }
  }
}
