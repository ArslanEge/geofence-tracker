import { STATUS_COLORS, STATUS_LABELS, STATUS_ORDER } from '../lib/status';

interface MapLegendProps {
  routes?: boolean;
  track?: boolean;
}

// Key for the map colours, at the bottom left of a map.
export default function MapLegend({ routes = true, track = false }: MapLegendProps) {
  return (
    <div className="pointer-events-none absolute bottom-3 left-3 hidden max-w-[60%] flex-wrap sm:flex gap-x-3.5 gap-y-1 rounded-md border border-line bg-surface px-3 py-2 text-[12.5px]">
      {STATUS_ORDER.map((s) => (
        <span key={s} className="flex items-center gap-1.5">
          <span className="size-2 rounded-full" style={{ background: STATUS_COLORS[s] }} />
          {STATUS_LABELS[s]}
        </span>
      ))}
      <span className="flex items-center gap-1.5">
        <span className="h-2 w-3.5 rounded-[2px] border border-primary bg-[#DCEFD3]" />
        Field
      </span>
      {routes && (
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 border-t-2 border-dashed border-paused" />
          Route
        </span>
      )}
      {track && (
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 border-t-[3px] border-primary-hover" />
          Track
        </span>
      )}
    </div>
  );
}
