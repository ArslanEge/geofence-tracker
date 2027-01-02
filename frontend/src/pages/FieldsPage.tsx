import { useState } from 'react';
import { Link } from 'react-router';
import type { FormEvent } from 'react';
import Button from '../components/Button';
import { ChevronRightIcon, PolygonIcon } from '../components/icons';
import { useAppData } from '../data/context';
import { useFetch } from '../data/useFetch';
import { useToasts } from '../feedback/toasts';
import PageHeader from '../layout/PageHeader';
import * as api from '../lib/api';
import { dayKey, dayRange } from '../lib/days';
import { describeRules, formatHectares } from '../lib/format';
import { machinesInside } from '../lib/geo';
import type { Geofence, GeoJSONLineString, GeoJSONPolygon } from '../lib/types';
import { useNow } from '../lib/useNow';
import MapFrame from '../map/MapFrame';
import MapBanner from '../map/MapBanner';
import MapLegend from '../map/MapLegend';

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
  const { geofences, devices, createGeofence, loaded } = useAppData();
  const now = useNow(60_000);
  // Hectares worked today per field, fetched again once a minute.
  const coverage = useFetch('today', (token) => api.getCoverage(token, dayRange(dayKey(new Date()))), now.getTime());

  function rulesOf(g: Geofence): string | null {
    const rules = describeRules(g.speed_limit_kmh, g.max_stay_minutes);
    return rules && `Rules: ${rules}`;
  }

  function workedToday(id: string): string | null {
    const c = coverage.data?.fields.find((f) => f.geofence_id === id);
    if (!c) return null;
    return `${formatHectares(c.worked_ha)} of ${formatHectares(c.area_ha)} worked today`;
  }
  const toasts = useToasts();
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
    toasts.success(`Field ${field.name} saved.`);
    setPending(null);
    setSelectedId(field.id);
    return true;
  }

  return (
    <>
      <PageHeader
        title="Fields"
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
                <MapBanner>
                  <span>Click to place the corners of the field. Click the first corner again to close it.</span>
                  <Button size="sm" onClick={() => setDrawing(false)}>
                    Cancel
                  </Button>
                </MapBanner>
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
                return (
                  <li key={g.id} className="border-t border-line-soft first:border-t-0">
                    {/* The whole row opens the field; pointing at it lights the field up on the map. */}
                    <Link
                      to={`/fields/${g.id}`}
                      onMouseEnter={() => setSelectedId(g.id)}
                      onMouseLeave={() => setSelectedId(null)}
                      onFocus={() => setSelectedId(g.id)}
                      onBlur={() => setSelectedId(null)}
                      className="group flex items-center gap-3 px-5 py-3 text-ink no-underline hover:bg-sunken"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{g.name}</span>
                        <span className="block text-[12.5px] text-muted">
                          {inside.length === 0
                            ? 'No machines inside'
                            : `${inside.map((d) => d.name).join(', ')} inside`}
                        </span>
                        {rulesOf(g) && <span className="block text-[12.5px] text-muted">{rulesOf(g)}</span>}
                        {workedToday(g.id) && (
                          <span className="block text-[12.5px] text-muted">{workedToday(g.id)}</span>
                        )}
                      </span>
                      <ChevronRightIcon className="shrink-0 text-muted opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 group-focus-visible:opacity-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </>
  );
}
