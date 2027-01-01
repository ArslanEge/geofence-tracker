import { useState } from 'react';
import { Link } from 'react-router';
import SimControls from '../components/SimControls';
import StatusPill, { StatusDot } from '../components/StatusPill';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { countWord, formatRelative, plural } from '../lib/format';
import { fieldsContaining } from '../lib/geo';
import { machineStatus } from '../lib/status';
import { useNow } from '../lib/useNow';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

export default function LiveMapPage() {
  const { devices, geofences } = useAppData();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const now = useNow();

  const selected = devices.find((d) => d.id === selectedId) ?? null;
  const onMap = devices.filter((d) => d.last_lat !== null).length;
  const sorted = [...devices].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title="Live map"
        summary={
          devices.length === 0
            ? 'No machines yet.'
            : `${countWord(onMap)} of ${countWord(devices.length, true)} ${plural(devices.length, 'machine has', 'machines have')} reported a position.`
        }
      />

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <MapFrame
          frameClassName="min-h-[440px]"
          geofences={geofences}
          devices={devices}
          selectedDeviceId={selectedId}
          onSelectDevice={setSelectedId}
          label="Live map of machines and fields"
          overlay={<MapLegend />}
        />

        <aside className="flex w-full shrink-0 flex-col border-line bg-surface lg:w-[320px] lg:border-l">
          {selected && (
            <div className="flex flex-col gap-3 border-b border-line p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="m-0 truncate text-base font-bold">{selected.name}</h2>
                  <p className="m-0 text-[12.5px] text-muted">
                    {selected.last_seen_at ? `Last seen ${formatRelative(selected.last_seen_at, now)}` : 'No position yet'}
                  </p>
                </div>
                <StatusPill status={machineStatus(selected)} />
              </div>
              <SimControls device={selected} />
              <div className="flex gap-4 text-[13.5px] font-semibold">
                <Link to={`/machines/${selected.id}`} className="text-primary-hover">
                  Machine page
                </Link>
                <Link to={`/history?machine=${selected.id}`} className="text-primary-hover">
                  History
                </Link>
              </div>
            </div>
          )}

          <h2 className="m-0 px-5 pt-4 pb-2 text-[13.5px] font-medium text-muted">Machines</h2>
          {devices.length === 0 ? (
            <p className="m-0 px-5 pb-5 text-[13.5px] text-muted">
              No machines yet. <Link to="/machines?add=1" className="font-semibold text-primary-hover">Add one</Link>.
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col p-0 pb-3 lg:overflow-y-auto">
              {sorted.map((d) => {
                const fields = fieldsContaining(d, geofences);
                const active = d.id === selectedId;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSelectedId(active ? null : d.id)}
                      className={`flex w-full items-center gap-3 px-5 py-2.5 text-left transition-colors duration-[120ms] ${
                        active ? 'bg-primary-soft' : 'hover:bg-sunken'
                      }`}
                    >
                      <StatusDot status={machineStatus(d)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{d.name}</span>
                        <span className="block truncate text-[12.5px] text-muted">
                          {d.last_lat === null
                            ? 'No position yet'
                            : fields.length
                              ? `In ${fields.map((f) => f.name).join(', ')}`
                              : 'Outside fields'}
                        </span>
                      </span>
                      <span className="shrink-0 text-[12px] text-muted">
                        {d.last_seen_at ? formatRelative(d.last_seen_at, now) : ''}
                      </span>
                    </button>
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
