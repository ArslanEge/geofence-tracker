import { useState } from 'react';
import { Link } from 'react-router';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { PlayIcon, StopIcon } from '../components/icons';
import SimControls from '../components/SimControls';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { countWord, formatRelative, plural } from '../lib/format';
import { countByStatus, machineStatus } from '../lib/status';
import { useNow } from '../lib/useNow';

export default function SimulationPage() {
  const { devices, simulate, loaded } = useAppData();
  const [busy, setBusy] = useState(false);
  const now = useNow();

  const counts = countByStatus(devices);
  const sorted = [...devices].sort((a, b) => a.name.localeCompare(b.name));
  const startable = devices.filter((d) => d.route !== null && d.sim_status !== 'running');
  const stoppable = devices.filter((d) => d.sim_status !== 'stopped');

  async function runAll(action: 'start' | 'stop') {
    setBusy(true);
    const targets = action === 'start' ? startable : stoppable;
    for (const d of targets) await simulate(d.id, action);
    setBusy(false);
  }

  return (
    <>
      <PageHeader
        title="Simulation"
        summary={
          devices.length === 0
            ? 'No machines yet.'
            : `${countWord(counts.working)} ${plural(counts.working, 'machine is', 'machines are')} driving ${plural(counts.working, 'its route', 'their routes')}, ${counts.paused} paused.`
        }
        actions={
          <>
            <Button icon={<StopIcon />} disabled={busy || stoppable.length === 0} onClick={() => runAll('stop')}>
              Stop all
            </Button>
            <Button
              variant="primary"
              icon={<PlayIcon />}
              disabled={busy || startable.length === 0}
              onClick={() => runAll('start')}
            >
              Start all with routes
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        <p className="m-0 max-w-[75ch] text-[13.5px] text-muted">
          The simulator drives each machine along its route and sends its position over MQTT, the
          same way a real tracker would. Positions, alerts and history all come from those messages.
        </p>

        {loaded && devices.length === 0 ? (
          <EmptyState title="No machines to simulate.">
            Add a machine and draw its route first.
          </EmptyState>
        ) : (
          devices.length > 0 && (
            <Card padded={false} title="Machines">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px] whitespace-nowrap">
                  <thead>
                    <tr className="border-y border-line bg-sunken text-[12.5px] text-muted">
                      <th className="px-5 py-2 font-medium">Machine</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Route</th>
                      <th className="px-3 py-2 font-medium">Last position</th>
                      <th className="px-5 py-2 font-medium">
                        <span className="sr-only">Controls</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((d) => (
                      <tr key={d.id} className="border-b border-line-soft last:border-b-0">
                        <td className="px-5 py-[11px] font-semibold">
                          <Link to={`/machines/${d.id}`} className="text-ink no-underline hover:text-primary hover:underline">
                            {d.name}
                          </Link>
                        </td>
                        <td className="px-3 py-[11px]">
                          <StatusPill status={machineStatus(d)} />
                        </td>
                        <td className="px-3 py-[11px]">
                          {d.route ? (
                            <span className="text-ink-soft">{d.route.coordinates.length} points</span>
                          ) : (
                            <Link to={`/routes?machine=${d.id}`} className="font-semibold text-primary-hover">
                              Draw route
                            </Link>
                          )}
                        </td>
                        <td className="px-3 py-[11px] whitespace-nowrap text-muted">
                          {d.last_seen_at ? formatRelative(d.last_seen_at, now) : 'Never'}
                        </td>
                        <td className="px-5 py-2">
                          <div className="flex justify-end">
                            <SimControls device={d} />
                          </div>
                        </td>
                      </tr>
                    ))}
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
