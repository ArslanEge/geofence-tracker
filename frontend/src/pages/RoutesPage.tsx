import { useState } from 'react';
import { useSearchParams } from 'react-router';
import Button from '../components/Button';
import EmptyState from '../components/EmptyState';
import { RouteIcon } from '../components/icons';
import { StatusDot } from '../components/StatusPill';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { countWord, plural } from '../lib/format';
import { machineStatus } from '../lib/status';
import type { GeoJSONLineString, GeoJSONPolygon } from '../lib/types';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

export default function RoutesPage() {
  const { devices, geofences, setRoute, loaded } = useAppData();
  const [params, setParams] = useSearchParams();
  const [drawing, setDrawing] = useState(false);
  const [pending, setPending] = useState<GeoJSONLineString | null>(null);
  const [saving, setSaving] = useState(false);

  const sorted = [...devices].sort((a, b) => a.name.localeCompare(b.name));
  const selectedId = params.get('machine') ?? sorted[0]?.id ?? null;
  const selected = devices.find((d) => d.id === selectedId) ?? null;
  const withRoute = devices.filter((d) => d.route !== null).length;

  function select(id: string) {
    setParams({ machine: id }, { replace: true });
    setDrawing(false);
    setPending(null);
  }

  function handleDrawn(shape: GeoJSONPolygon | GeoJSONLineString) {
    if (shape.type !== 'LineString') return;
    setPending(shape);
    setDrawing(false);
  }

  async function save() {
    if (!selected || !pending) return;
    setSaving(true);
    if (await setRoute(selected.id, pending)) setPending(null);
    setSaving(false);
  }

  return (
    <>
      <PageHeader
        title="Routes"
        summary={
          devices.length === 0
            ? 'No machines yet.'
            : `${countWord(withRoute)} of ${countWord(devices.length, true)} ${plural(devices.length, 'machine has', 'machines have')} a route to drive.`
        }
        actions={
          selected && (
            <Button
              variant="primary"
              icon={<RouteIcon />}
              disabled={drawing || pending !== null}
              onClick={() => setDrawing(true)}
            >
              {selected.route ? 'Redraw route' : 'Draw route'}
            </Button>
          )
        }
      />

      {loaded && devices.length === 0 ? (
        <div className="p-5 lg:p-7">
          <EmptyState title="No machines to give a route to.">
            Add a machine on the Machines page first.
          </EmptyState>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside className="flex w-full shrink-0 flex-col border-line bg-surface lg:w-[280px] lg:border-r">
            <h2 className="m-0 px-5 pt-4 pb-2 text-[13.5px] font-medium text-muted">Machines</h2>
            <ul className="m-0 list-none p-0 pb-3">
              {sorted.map((d) => {
                const active = d.id === selectedId;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => select(d.id)}
                      className={`flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors duration-[120ms] ${
                        active ? 'bg-primary-soft' : 'hover:bg-sunken'
                      }`}
                    >
                      <StatusDot status={machineStatus(d)} />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{d.name}</span>
                      <span className="shrink-0 text-[12.5px] text-muted">
                        {d.route ? `${d.route.coordinates.length} points` : 'No route'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <MapFrame
            frameClassName="min-h-[460px]"
            geofences={geofences}
            devices={devices}
            selectedDeviceId={selectedId}
            drawMode={drawing ? 'linestring' : null}
            pendingShape={pending}
            onShapeDrawn={handleDrawn}
            onSelectDevice={select}
            label="Map of machine routes"
            overlay={
              <>
                <MapLegend />
                {(drawing || pending) && selected && (
                  <div className="absolute top-3 left-3 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-3 rounded-md border border-line bg-surface px-4 py-2.5 text-[13.5px]">
                    {drawing ? (
                      <>
                        <span>
                          Click to add points to {selected.name}'s route. Double-click the last point to finish.
                        </span>
                        <Button size="sm" onClick={() => setDrawing(false)}>
                          Cancel
                        </Button>
                      </>
                    ) : (
                      <>
                        <span>
                          New route for {selected.name}: {pending?.coordinates.length} points.
                        </span>
                        <Button size="sm" variant="primary" disabled={saving} onClick={save}>
                          Save route
                        </Button>
                        <Button size="sm" onClick={() => setPending(null)}>
                          Discard
                        </Button>
                      </>
                    )}
                  </div>
                )}
              </>
            }
          />
        </div>
      )}
    </>
  );
}
