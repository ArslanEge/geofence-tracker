import { useState } from 'react';
import type { Device, Track } from './types';

interface TrackPanelProps {
  device: Device | null;
  track: Track | null;
  loading: boolean;
  onShow: (deviceId: string, from: Date, to: Date) => void;
  onClear: () => void;
}

const RANGES = [
  { label: 'Last 15 minutes', minutes: 15 },
  { label: 'Last hour', minutes: 60 },
  { label: 'Last 6 hours', minutes: 6 * 60 },
  { label: 'Last 24 hours', minutes: 24 * 60 },
];

// Shows where the selected device has been, as a line on the map.
export default function TrackPanel({ device, track, loading, onShow, onClear }: TrackPanelProps) {
  const [minutes, setMinutes] = useState(60);

  if (!device) {
    return (
      <div>
        <h3>History</h3>
        <p style={{ fontSize: 12, color: '#666' }}>Select a device to see where it has been.</p>
      </div>
    );
  }

  function handleShow() {
    if (!device) return;
    const to = new Date();
    const from = new Date(to.getTime() - minutes * 60 * 1000);
    onShow(device.id, from, to);
  }

  const showingThisDevice = track?.device_id === device.id;

  return (
    <div>
      <h3>History: {device.name}</h3>
      <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} style={{ flex: 1 }}>
          {RANGES.map((r) => (
            <option key={r.minutes} value={r.minutes}>
              {r.label}
            </option>
          ))}
        </select>
        <button onClick={handleShow} disabled={loading}>
          {loading ? 'Loading...' : 'Show track'}
        </button>
      </div>
      {showingThisDevice && (
        <div style={{ fontSize: 12, color: '#666', display: 'flex', justifyContent: 'space-between' }}>
          <span>
            {track.points.length === 0
              ? 'No positions in this time range'
              : `${track.points.length} points shown (purple line)`}
          </span>
          <button onClick={onClear}>Clear</button>
        </div>
      )}
    </div>
  );
}
