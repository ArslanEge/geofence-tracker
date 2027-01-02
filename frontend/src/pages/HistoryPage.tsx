import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import { PauseIcon, PlayIcon } from '../components/icons';
import Select from '../components/Select';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { formatTime } from '../lib/format';
import type { Track, TrackPoint } from '../lib/types';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

const RANGES = [
  { label: 'Last 15 minutes', minutes: 15 },
  { label: 'Last hour', minutes: 60 },
  { label: 'Last 6 hours', minutes: 6 * 60 },
  { label: 'Last 24 hours', minutes: 24 * 60 },
];

// Replay runs this many times faster than real time.
const SPEEDS = [1, 5, 20, 60];

// The position at time t (ms), interpolated between the two nearest points.
function positionAt(points: TrackPoint[], times: number[], t: number): TrackPoint {
  if (t <= times[0]) return points[0];
  const last = points.length - 1;
  if (t >= times[last]) return points[last];
  let lo = 0;
  let hi = last;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - times[lo]) / (times[hi] - times[lo] || 1);
  return {
    lat: points[lo].lat + (points[hi].lat - points[lo].lat) * f,
    lon: points[lo].lon + (points[hi].lon - points[lo].lon) * f,
    timestamp: new Date(t).toISOString(),
  };
}

// Replay state for a loaded track: the current position and the controls.
function useReplay(track: Track) {
  const times = track.points.map((p) => new Date(p.timestamp).getTime());
  const start = times[0];
  const end = times[times.length - 1];

  const [t, setT] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(20);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const step = (frameTime: number) => {
      const elapsed = frameTime - previous;
      previous = frameTime;
      setT((current) => {
        const next = current + elapsed * speed;
        if (next >= end) {
          setPlaying(false);
          return end;
        }
        return next;
      });
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [playing, speed, end]);

  function togglePlay() {
    if (!playing && t >= end) setT(start);
    setPlaying((p) => !p);
  }

  return {
    point: positionAt(track.points, times, t),
    controls: (
      <div className="flex flex-wrap items-center gap-3 border-t border-line bg-surface px-5 py-3 lg:px-7">
        <Button
          variant="primary"
          size="sm"
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          onClick={togglePlay}
          disabled={end <= start}
        >
          {playing ? 'Pause' : 'Play'}
        </Button>
        <label htmlFor="replay-time" className="sr-only">
          Replay time
        </label>
        <input
          id="replay-time"
          type="range"
          min={start}
          max={end}
          step={1000}
          value={t}
          onChange={(e) => setT(Number(e.target.value))}
          className="min-w-[160px] flex-1 accent-primary"
        />
        <span className="w-12 text-[13.5px] font-semibold">{formatTime(new Date(t))}</span>
        <span className="flex items-center gap-2 text-[13px] text-muted">
          <label htmlFor="replay-speed">Speed</label>
          <Select
            id="replay-speed"
            size="xs"
            value={String(speed)}
            onValueChange={(v) => setSpeed(Number(v))}
            options={SPEEDS.map((s) => ({ value: String(s), label: `${s}×` }))}
          />
        </span>
      </div>
    ),
  };
}

// Keyed by track, so the replay state resets whenever a new track is loaded.
function TrackView({ track }: { track: Track }) {
  const { geofences, devices } = useAppData();
  const name = devices.find((d) => d.id === track.device_id)?.name;
  const { point, controls } = useReplay(track);

  return (
    <>
      <MapFrame
        frameClassName="min-h-[440px]"
        geofences={geofences}
        // No live marker: next to the replay dot it reads as a second machine.
        devices={[]}
        showRoutes={false}
        fitTo="none"
        track={track.points}
        replayPoint={point}
        replayLabel={name}
        label="Map of the machine's track"
        overlay={<MapLegend statuses={false} routes={false} track />}
      />
      {controls}
    </>
  );
}

export default function HistoryPage() {
  const { devices, loadTrack, loaded } = useAppData();
  const [params, setParams] = useSearchParams();
  const [minutes, setMinutes] = useState(60);
  const [track, setTrack] = useState<Track | null>(null);
  const [loading, setLoading] = useState(false);

  const sorted = [...devices].sort((a, b) => a.name.localeCompare(b.name));
  const machineId = params.get('machine') ?? sorted[0]?.id ?? '';

  async function show() {
    if (!machineId) return;
    setLoading(true);
    const to = new Date();
    const from = new Date(to.getTime() - minutes * 60_000);
    setTrack(await loadTrack(machineId, from, to));
    setLoading(false);
  }

  const showing = track && track.device_id === machineId ? track : null;
  const first = showing?.points[0];
  const last = showing?.points[showing.points.length - 1];

  return (
    <>
      <PageHeader
        title="History and replay"
      />

      {loaded && devices.length === 0 ? (
        <div className="p-5 lg:p-7">
          <EmptyState title="No machines yet.">History appears once a machine has reported positions.</EmptyState>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex flex-wrap items-end gap-3 border-b border-line bg-surface px-5 py-3 lg:px-7">
            <div className="flex flex-col gap-1 text-[13px] font-medium text-ink-soft">
              <label htmlFor="history-machine">Machine</label>
              <Select
                id="history-machine"
                className="min-w-[180px]"
                value={machineId}
                onValueChange={(v) => {
                  setParams({ machine: v }, { replace: true });
                  setTrack(null);
                }}
                options={sorted.map((d) => ({ value: d.id, label: d.name }))}
              />
            </div>
            <div className="flex flex-col gap-1 text-[13px] font-medium text-ink-soft">
              <label htmlFor="history-range">Time range</label>
              <Select
                id="history-range"
                className="min-w-[180px]"
                value={String(minutes)}
                onValueChange={(v) => setMinutes(Number(v))}
                options={RANGES.map((r) => ({ value: String(r.minutes), label: r.label }))}
              />
            </div>
            <Button variant="primary" onClick={show} disabled={loading || !machineId}>
              {loading ? 'Loading' : 'Show track'}
            </Button>
            {first && last && showing && (
              <p className="m-0 ml-auto self-end pb-2.5 text-[13px] text-muted">
                {showing.points.length} positions, {formatTime(first.timestamp)} to {formatTime(last.timestamp)}
              </p>
            )}
          </div>

          {showing && showing.points.length > 0 ? (
            <TrackView key={`${showing.device_id}-${showing.from}`} track={showing} />
          ) : (
            <div className="p-5 lg:p-7">
              {showing ? (
                <EmptyState title="No positions in this time range.">
                  The machine did not report a position. Pick a longer range or start its simulation.
                </EmptyState>
              ) : (
                <p className="m-0 text-[13.5px] text-muted">The track appears here as a line you can replay.</p>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}
