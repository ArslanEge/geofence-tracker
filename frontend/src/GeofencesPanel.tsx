import { useState } from 'react';
import * as api from './api';
import type { Geofence } from './types';

interface GeofencesPanelProps {
  token: string;
  geofences: Geofence[];
  onGeofencesChange: (geofences: Geofence[]) => void;
}

export default function GeofencesPanel({
  token,
  geofences,
  onGeofencesChange,
}: GeofencesPanelProps) {
  const [error, setError] = useState<string | null>(null);

  async function handleDelete(id: string) {
    try {
      await api.deleteGeofence(token, id);
      onGeofencesChange(geofences.filter((g) => g.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete geofence');
    }
  }

  return (
    <div>
      <h3>Geofences</h3>
      <p style={{ fontSize: 12, color: '#666' }}>
        Draw a polygon on the map (top-left toolbar) to add one.
      </p>
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {geofences.map((g) => (
          <li
            key={g.id}
            style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}
          >
            <span>{g.name}</span>
            <button onClick={() => handleDelete(g.id)}>Delete</button>
          </li>
        ))}
        {geofences.length === 0 && <li style={{ color: '#888' }}>No geofences yet</li>}
      </ul>
    </div>
  );
}
