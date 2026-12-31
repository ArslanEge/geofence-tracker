import { useState } from 'react';
import type { FormEvent } from 'react';
import * as api from './api';
import type { Device, SimAction, SimStatus } from './types';

interface DevicesPanelProps {
  token: string;
  devices: Device[];
  selectedDeviceId: string | null;
  onSelect: (id: string | null) => void;
  onDevicesChange: (devices: Device[]) => void;
  onSimulation: (id: string, action: SimAction) => void;
  onRefresh: () => void;
}

const STATUS_COLORS: Record<SimStatus, string> = {
  running: '#16a34a',
  paused: '#d97706',
  stopped: '#6b7280',
};

export default function DevicesPanel({
  token,
  devices,
  selectedDeviceId,
  onSelect,
  onDevicesChange,
  onSimulation,
  onRefresh,
}: DevicesPanelProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const device = await api.createDevice(token, name.trim());
      onDevicesChange([device, ...devices]);
      onSelect(device.id);
      setName('');
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add device');
    }
  }

  async function handleDelete(id: string) {
    try {
      await api.deleteDevice(token, id);
      onDevicesChange(devices.filter((d) => d.id !== id));
      if (selectedDeviceId === id) onSelect(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete device');
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h3>Devices</h3>
        <button onClick={onRefresh} title="Reload devices and their last positions">
          Refresh
        </button>
      </div>
      <p style={{ fontSize: 12, color: '#666', margin: '0 0 8px' }}>
        Select a device, then draw its route with the line tool on the map.
      </p>
      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Device name (e.g. Tractor 1)"
          style={{ flex: 1, padding: 6 }}
        />
        <button type="submit">Add</button>
      </form>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {devices.map((d) => {
          const selected = d.id === selectedDeviceId;
          return (
            <li
              key={d.id}
              onClick={() => onSelect(selected ? null : d.id)}
              style={{
                padding: 8,
                marginBottom: 6,
                borderRadius: 6,
                cursor: 'pointer',
                border: selected ? '2px solid #ea580c' : '1px solid #e5e7eb',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{d.name}</strong>
                <span style={{ fontSize: 12, color: STATUS_COLORS[d.sim_status] }}>
                  {d.sim_status}
                </span>
              </div>
              <div style={{ fontSize: 12, color: '#666', margin: '4px 0' }}>
                {d.route ? `Route: ${d.route.coordinates.length} points` : 'No route yet'}
                {d.last_seen_at && ` · last seen ${new Date(d.last_seen_at).toLocaleTimeString()}`}
              </div>
              {/* stopPropagation so clicking a button doesn't also toggle selection */}
              <div style={{ display: 'flex', gap: 4 }} onClick={(e) => e.stopPropagation()}>
                <button
                  disabled={!d.route || d.sim_status === 'running'}
                  onClick={() => onSimulation(d.id, 'start')}
                >
                  {d.sim_status === 'paused' ? 'Resume' : 'Start'}
                </button>
                <button
                  disabled={d.sim_status !== 'running'}
                  onClick={() => onSimulation(d.id, 'pause')}
                >
                  Pause
                </button>
                <button
                  disabled={d.sim_status === 'stopped'}
                  onClick={() => onSimulation(d.id, 'stop')}
                >
                  Stop
                </button>
                <button style={{ marginLeft: 'auto' }} onClick={() => handleDelete(d.id)}>
                  Delete
                </button>
              </div>
            </li>
          );
        })}
        {devices.length === 0 && <li style={{ color: '#888' }}>No devices yet</li>}
      </ul>
    </div>
  );
}
