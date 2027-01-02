import { useState } from 'react';
import { Link } from 'react-router';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { PlayIcon, StopIcon } from '../components/icons';
import SimControls from '../components/SimControls';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import { useDialogs } from '../feedback/dialogs';
import { useToasts } from '../feedback/toasts';
import PageHeader from '../layout/PageHeader';
import { formatDistance, formatRelative, plural } from '../lib/format';
import { routeLengthM } from '../lib/geo';
import { machineStatus } from '../lib/status';
import { useNow } from '../lib/useNow';

export default function SimulationPage() {
  const { devices, simulate, loaded } = useAppData();
  const toasts = useToasts();
  const { confirm } = useDialogs();
  const [busy, setBusy] = useState(false);
  const now = useNow();

  const sorted = [...devices].sort((a, b) => a.name.localeCompare(b.name));
  const startable = devices.filter((d) => d.route !== null && d.sim_status !== 'running');
  const stoppable = devices.filter((d) => d.sim_status !== 'stopped');

  async function runAll(action: 'start' | 'stop') {
    const targets = action === 'start' ? startable : stoppable;
    // Stopping the whole fleet is one click away from the start button, so it
    // asks first. It can be undone, hence no red.
    if (
      action === 'stop' &&
      !(await confirm({
        title: `Stop ${targets.length === 1 ? targets[0].name : `all ${targets.length} machines`}?`,
        message: `${targets.length === 1 ? 'It stops' : 'They stop'} sending positions until you start ${targets.length === 1 ? 'it' : 'them'} again. Routes stay as they are.`,
        confirmLabel: targets.length === 1 ? 'Stop' : 'Stop all',
        neutral: true,
      }))
    ) {
      return;
    }
    setBusy(true);
    let done = 0;
    for (const d of targets) if (await simulate(d.id, action)) done += 1;
    setBusy(false);
    if (done > 0) {
      toasts.success(`${done} ${plural(done, 'machine', 'machines')} ${action === 'start' ? 'started' : 'stopped'}.`);
    }
  }

  return (
    <>
      <PageHeader
        title="Simulation"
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
        {loaded && devices.length === 0 ? (
          <EmptyState title="No machines to simulate.">
            Add a machine and draw its route first.
          </EmptyState>
        ) : (
          devices.length > 0 && (
            <Card padded={false} title="Machines">
              <div className="relative overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px] whitespace-nowrap">
                  <thead>
                    <tr className="border-y border-line bg-sunken text-[12.5px] text-muted">
                      <th className="px-5 py-2 font-medium">Machine</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Route</th>
                      <th className="px-3 py-2 font-medium">Last seen</th>
                      <th className="px-5 py-2 font-medium">
                        <span className="sr-only">Controls</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((d) => (
                      <tr key={d.id} className="border-b border-line-soft last:border-b-0">
                        <td className="px-5 py-[11px] font-semibold">
                          <Link to={`/machines/${d.id}`} className="text-ink no-underline hover:text-link hover:underline">
                            {d.name}
                          </Link>
                        </td>
                        <td className="px-3 py-[11px]">
                          <StatusPill status={machineStatus(d)} />
                        </td>
                        <td className="px-3 py-[11px]">
                          {d.route ? (
                            <span className="text-ink-soft">{formatDistance(routeLengthM(d.route))}</span>
                          ) : (
                            <span className="text-muted">No route</span>
                          )}
                        </td>
                        <td className="px-3 py-[11px] whitespace-nowrap text-muted">
                          {d.last_seen_at ? formatRelative(d.last_seen_at, now) : 'Never'}
                        </td>
                        <td className="px-5 py-2">
                          <div className="flex justify-end">
                            <SimControls device={d} aligned />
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
