import type { ReactNode } from 'react';
import MapView from './MapView';
import type { MapViewProps } from './MapView';

interface MapFrameProps extends MapViewProps {
  // Floating elements drawn over the map (legend, hints).
  overlay?: ReactNode;
  frameClassName?: string;
}

// Gives the map a definite size inside flex layouts: the map fills an
// absolutely positioned box, so it always knows its height.
export default function MapFrame({ overlay, frameClassName = '', ...mapProps }: MapFrameProps) {
  return (
    <div data-map-frame className={`relative min-h-[320px] flex-1 bg-page ${frameClassName}`}>
      <div className="absolute inset-0">
        <MapView {...mapProps} />
      </div>
      {overlay}
    </div>
  );
}
