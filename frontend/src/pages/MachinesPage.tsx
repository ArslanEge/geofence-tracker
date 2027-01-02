import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { ChevronRightIcon, PlusIcon } from '../components/icons';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import { useToasts } from '../feedback/toasts';
import PageHeader from '../layout/PageHeader';
import { formatDistance, formatRelative } from '../lib/format';
import { fieldNow, routeLengthM } from '../lib/geo';
import FieldNowText from '../components/FieldNow';
import { KIND_LABELS } from '../lib/machines';
import { machineStatus, STATUS_LABELS, STATUS_ORDER } from '../lib/status';
import type { MachineStatus } from '../lib/status';
import { useNow } from '../lib/useNow';

function AddMachineForm({ onDone }: { onDone: () => void }) {
  const { createDevice } = useAppData();
  const toasts = useToasts();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Enter a name for the machine.');
      return;
    }
    setBusy(true);
    const device = await createDevice(trimmed);
    setBusy(false);
    if (device) {
      toasts.success(`Machine ${device.name} added.`);
      onDone();
      navigate(`/machines/${device.id}`);
    }
  }

  return (
    <Card title="Add machine">
      <form onSubmit={handleSubmit} className="flex flex-wrap items-start gap-3" noValidate>
        <div className="flex min-w-[240px] flex-1 flex-col gap-1">
          <label htmlFor="machine-name" className="text-[13.5px] font-medium text-ink-soft">
            Name
          </label>
          <input
            id="machine-name"
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="Tractor 1"
            aria-describedby="machine-name-error"
            aria-invalid={error ? true : undefined}
            className="h-10 rounded-md border border-line bg-sunken px-3 text-sm outline-none focus:border-primary"
          />
          <span id="machine-name-error" aria-live="polite" className="min-h-[18px] text-[12.5px] text-danger-text">
            {error}
          </span>
        </div>
        <div className="flex gap-2 pt-6">
          <Button type="submit" variant="primary" disabled={busy}>
            Add machine
          </Button>
          <Button onClick={onDone}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

const FILTERS: (MachineStatus | 'all')[] = ['all', ...STATUS_ORDER];

export default function MachinesPage() {
  const navigate = useNavigate();
  const { devices, geofences, loaded } = useAppData();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<MachineStatus | 'all'>('all');
  const now = useNow();

  const adding = params.get('add') === '1';
  const setAdding = (open: boolean) => setParams(open ? { add: '1' } : {}, { replace: true });

  const shown = devices
    .filter((d) => filter === 'all' || machineStatus(d) === filter)
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageHeader
        title="Machines"
        actions={
          <Button variant="primary" icon={<PlusIcon />} onClick={() => setAdding(true)} disabled={adding}>
            Add machine
          </Button>
        }
      />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        {adding && <AddMachineForm onDone={() => setAdding(false)} />}

        {loaded && devices.length === 0 && !adding ? (
          <EmptyState
            title="No machines yet."
            action={
              <Button variant="primary" size="sm" onClick={() => setAdding(true)}>
                Add a machine
              </Button>
            }
          >
            A machine is anything you track: a tractor, a sprayer or a drone. After adding one,
            draw its route and start the simulation.
          </EmptyState>
        ) : (
          devices.length > 0 && (
            <Card
              padded={false}
              title="All machines"
              actions={
                <div role="group" aria-label="Filter by status" className="flex overflow-hidden rounded-md border border-line text-[12.5px]">
                  {FILTERS.map((f) => (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={filter === f}
                      onClick={() => setFilter(f)}
                      className={`border-l border-line px-2.5 py-1.5 first:border-l-0 ${
                        filter === f ? 'bg-primary-soft font-semibold text-on-primary-soft' : 'bg-surface text-ink-soft hover:bg-sunken'
                      }`}
                    >
                      {f === 'all' ? 'All' : STATUS_LABELS[f]}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="relative overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px] whitespace-nowrap">
                  <thead>
                    <tr className="border-y border-line bg-sunken text-[12.5px] text-muted">
                      <th className="px-5 py-2 font-medium">Machine</th>
                      <th className="px-3 py-2 font-medium">Kind</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Field now</th>
                      <th className="px-3 py-2 font-medium">Route</th>
                      <th className="px-3 py-2 font-medium">Last seen</th>
                      <th className="w-10 px-3 py-2">
                        <span className="sr-only">Open</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((d) => {
                      return (
                        // The whole row opens the machine; the name is the link for the
                        // keyboard and screen readers, a click anywhere else does the same.
                        <tr
                          key={d.id}
                          onClick={(e) => {
                            if (!(e.target as HTMLElement).closest('a, button')) navigate(`/machines/${d.id}`);
                          }}
                          className="group cursor-pointer border-b border-line-soft last:border-b-0 hover:bg-sunken"
                        >
                          <td className="px-5 py-[11px] font-semibold">
                            {/* No link colour of its own: the row shows where it goes. */}
                            <Link to={`/machines/${d.id}`} className="rounded-sm text-ink no-underline">
                              {d.name}
                            </Link>
                          </td>
                          <td className="px-3 py-[11px] text-ink-soft">
                            {KIND_LABELS[d.kind]}
                          </td>
                          <td className="px-3 py-[11px]">
                            <StatusPill status={machineStatus(d)} />
                          </td>
                          <td className="px-3 py-[11px] text-ink-soft">
                            <FieldNowText value={fieldNow(d, geofences)} />
                          </td>
                          <td className="px-3 py-[11px]">
                            {d.route ? (
                              <span className="text-ink-soft">{formatDistance(routeLengthM(d.route))}</span>
                            ) : (
                              <Link to={`/machines/${d.id}?draw=1`} className="font-semibold text-link">
                                Draw route
                              </Link>
                            )}
                          </td>
                          <td className="px-3 py-[11px] whitespace-nowrap text-muted">
                            {d.last_seen_at ? formatRelative(d.last_seen_at, now) : 'Never'}
                          </td>
                          <td className="px-3 py-[11px] text-right">
                            <ChevronRightIcon className="inline text-muted opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100" />
                          </td>
                        </tr>
                      );
                    })}
                    {shown.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-5 py-5 text-muted">
                          No {filter === 'all' ? '' : STATUS_LABELS[filter as MachineStatus].toLowerCase()} machines.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )
        )}
      </div>
    </>
  );
}
