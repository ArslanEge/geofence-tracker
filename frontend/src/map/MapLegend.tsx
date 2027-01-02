import { useState } from 'react';
import { ChevronDownIcon } from '../components/icons';
import { STATUS_COLORS, STATUS_LABELS, STATUS_ORDER } from '../lib/status';

interface MapLegendProps {
  // Machine status dots; off where no live machines are drawn.
  statuses?: boolean;
  routes?: boolean;
  track?: boolean;
  // Label of the worked-area swatch; no swatch when left out.
  worked?: string;
}

// Open or folded, the same on every map and kept between visits.
const STORAGE_KEY = 'geofence_legend_open';

function readOpen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

function saveOpen(open: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, String(open));
  } catch {
    // Private mode: it folds for this visit only.
  }
}

const box = 'absolute bottom-3 left-3 hidden rounded-md border border-line bg-surface text-[12px] sm:flex';

// Key for the map colours, at the bottom left of a map. One line, and it
// folds into a small button so it does not cover the map.
export default function MapLegend({ statuses = true, routes = true, track = false, worked }: MapLegendProps) {
  const [open, setOpen] = useState(readOpen);

  function toggle(next: boolean) {
    setOpen(next);
    saveOpen(next);
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => toggle(true)}
        aria-expanded={false}
        className={`${box} h-7 items-center gap-1 px-2.5 font-medium text-ink-soft hover:text-ink`}
      >
        Legend
        <ChevronDownIcon className="rotate-180" width={14} height={14} />
      </button>
    );
  }

  return (
    <div className={`${box} max-w-[calc(100%-5rem)] items-center gap-x-3 gap-y-1 py-1.5 pr-1 pl-2.5`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        {statuses && STATUS_ORDER.map((s) => (
          <span key={s} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="size-2 rounded-full" style={{ background: STATUS_COLORS[s] }} />
            {STATUS_LABELS[s]}
          </span>
        ))}
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2 w-3.5 rounded-[2px] border border-primary bg-map-field" />
          Field
        </span>
        {worked && (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="h-2 w-3.5 rounded-[2px] bg-map-worked/60" />
            {worked}
          </span>
        )}
        {routes && (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3.5 border-t-2 border-dashed border-paused" />
            Route
          </span>
        )}
        {track && (
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="w-3.5 border-t-[3px] border-primary-hover" />
            Track
          </span>
        )}
      </div>
      <button
        type="button"
        onClick={() => toggle(false)}
        aria-expanded={true}
        aria-label="Hide legend"
        title="Hide legend"
        className="flex size-6 shrink-0 items-center justify-center rounded text-muted hover:bg-sunken hover:text-ink"
      >
        <ChevronDownIcon width={14} height={14} />
      </button>
    </div>
  );
}
