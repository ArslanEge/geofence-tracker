import { useState } from 'react';
import type { FormEvent } from 'react';
import * as api from './api';
import type { Device } from './types';

interface DevicesPanelProps {
  token: string;
  devices: Device[];
  onDevicesChange: (devices: Device[]) => void;
}

export default function DevicesPanel({ token, devices, onDevicesChange }: DevicesPanelProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    try {
      const device = await api.createDevice(token, name.trim());
      onDevicesChange([device, ...devices]);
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete device');
    }
  }

  return (
    <div>
      <h3>Devices</h3>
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
        {devices.map((d) => (
          <li
            key={d.id}
            style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}
          >
            <span>{d.name}</span>
            <button onClick={() => handleDelete(d.id)}>Delete</button>
          </li>
        ))}
        {devices.length === 0 && <li style={{ color: '#888' }}>No devices yet</li>}
      </ul>
    </div>
  );
}
