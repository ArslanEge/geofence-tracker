import { useState } from 'react';
import type { FormEvent } from 'react';
import Button from '../components/Button';
import ConfirmButton from '../components/ConfirmButton';
import { PolygonIcon } from '../components/icons';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { countWord, plural } from '../lib/format';
import { machinesInside } from '../lib/geo';
import type { GeoJSONLineString, GeoJSONPolygon } from '../lib/types';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function NameFieldForm({ onSave, onDiscard }: { onSave: (name: string) => Promise<boolean>; onDiscard: () => void }) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name for the field.');
      return;
    }
    setBusy(true);
    const ok = await onSave(trimmed);
    setBusy(false);
    if (!ok) setError('The field was not saved. Try again.');
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-2 border-b border-line bg-primary-soft/40 p-5">
      <label htmlFor="field-name" className="text-sm font-semibold">
        Name the new field
      </label>
      <input
        id="field-name"
        autoFocus
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(null);
        }}
        placeholder="North field"
        aria-describedby="field-name-error"
        aria-invalid={error ? true : undefined}
        className="h-10 rounded-md border border-line bg-surface px-3 text-sm outline-none focus:border-primary"
      />
      <span id="field-name-error" aria-live="polite" className="min-h-[18px] text-[12.5px] text-danger-text">
        {error}
      </span>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={busy}>
          Save field
        </Button>
        <Button size="sm" onClick={onDiscard}>
          Discard
        </Button>
      </div>
    </form>
  );
}

export default function FieldsPage() {
  const { geofences, devices, createGeofence, deleteGeofence, loaded } = useAppData();
  const [drawing, setDrawing] = useState(false);
  const [pending, setPending] = useState<GeoJSONPolygon | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  function handleDrawn(shape: GeoJSONPolygon | GeoJSONLineString) {
    if (shape.type !== 'Polygon') return;
    setPending(shape);
    setDrawing(false);
  }

  async function save(name: string) {
    if (!pending) return false;
    const field = await createGeofence(name, pending);
    if (!field) return false;
    setPending(null);
    setSelectedId(field.id);
    return true;
  }

  return (
    <>
      <PageHeader
        title="Fields"
        summary={
          geofences.length === 0
            ? 'No fields yet.'
            : `${countWord(geofences.length)} ${plural(geofences.length, 'field', 'fields')}. An alert is raised when a machine enters or leaves one.`
        }
        actions={
          <Button
            variant="primary"
            icon={<PolygonIcon />}
            disabled={drawing || pending !== null}
            onClick={() => setDrawing(true)}
          >
            Draw field
          </Button>
        }
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <MapFrame
          frameClassName="min-h-[460px]"
          geofences={geofences}
          devices={devices}
          highlightFieldId={selectedId}
          showRoutes={false}
          drawMode={drawing ? 'polygon' : null}
          pendingShape={pending}
          onShapeDrawn={handleDrawn}
          label="Map of fields"
          overlay={
            <>
              <MapLegend routes={false} />
              {drawing && (
                <div className="absolute top-3 left-3 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-3 rounded-md border border-line bg-surface px-4 py-2.5 text-[13.5px]">
                  <span>Click to place the corners of the field. Click the first corner again to close it.</span>
                  <Button size="sm" onClick={() => setDrawing(false)}>
                    Cancel
                  </Button>
                </div>
              )}
            </>
          }
        />

        <aside className="flex w-full shrink-0 flex-col border-line bg-surface lg:w-[340px] lg:border-l">
          {pending && <NameFieldForm onSave={save} onDiscard={() => setPending(null)} />}

          <h2 className="m-0 px-5 pt-4 pb-2 text-[13.5px] font-medium text-muted">All fields</h2>
          {loaded && geofences.length === 0 ? (
            <p className="m-0 px-5 pb-5 text-[13.5px] text-muted">
              No fields yet. Use Draw field and click the corners of the area on the map.
            </p>
          ) : (
            <ul className="m-0 list-none p-0 pb-3">
              {geofences.map((g) => {
                const inside = machinesInside(g, devices);
                const active = g.id === selectedId;
                return (
                  <li key={g.id} className={`border-t border-line-soft first:border-t-0 ${active ? 'bg-primary-soft' : ''}`}>
                    <div className="flex items-center gap-3 px-5 py-3">
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedId(active ? null : g.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block truncate text-sm font-semibold">{g.name}</span>
                        <span className="block text-[12.5px] text-muted">
                          {inside.length === 0
                            ? 'No machines inside'
                            : `${inside.map((d) => d.name).join(', ')} inside`}
                        </span>
                        <span className="block text-[12px] text-muted">Added {dateFormat.format(new Date(g.created_at))}</span>
                      </button>
                      <ConfirmButton
                        label="Delete"
                        confirmLabel="Confirm"
                        onConfirm={async () => {
                          if (await deleteGeofence(g.id) && selectedId === g.id) setSelectedId(null);
                        }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="m-0 mt-auto border-t border-line-soft px-5 py-3 text-[12.5px] text-muted">
            Deleting a field also deletes its alerts.
          </p>
        </aside>
      </div>
    </>
  );
}
