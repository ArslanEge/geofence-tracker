import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import AlertRow from '../components/AlertRow';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { PlusIcon } from '../components/icons';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { fieldsContaining, machinesInside } from '../lib/geo';
import { countWord, formatHeaderDate, formatRelative, plural, startOfDay } from '../lib/format';
import { countByStatus, machineStatus, STATUS_COLORS, STATUS_ORDER } from '../lib/status';
import type { Alarm } from '../lib/types';
import { useNow } from '../lib/useNow';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

const STATUS_RANK = { no_signal: 0, working: 1, paused: 2, stopped: 3 } as const;

function StatCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface px-5 py-[18px]">
      <span className="text-[13.5px] font-medium text-muted">{label}</span>
      {children}
    </div>
  );
}

function Figure({ value, unit }: { value: ReactNode; unit?: string }) {
  return (
    <div className="text-[30px] leading-none font-bold tracking-[-0.02em]">
      {value}
      {unit && <span className="text-base font-medium tracking-normal text-muted"> {unit}</span>}
    </div>
  );
}

// Alert counts for today and yesterday from the loaded list. When the list
// was cut at the API limit, a count can only be a lower bound.
function alertCounts(alarms: Alarm[], truncated: boolean, now: Date) {
  const today = startOfDay(now).getTime();
  const yesterday = today - 86_400_000;
  const oldest = alarms.length ? new Date(alarms[alarms.length - 1].occurred_at).getTime() : now.getTime();
  const todays = alarms.filter((a) => new Date(a.occurred_at).getTime() >= today);
  const hourly = Array.from({ length: now.getHours() + 1 }, () => 0);
  for (const a of todays) hourly[new Date(a.occurred_at).getHours()] += 1;
  return {
    today: todays,
    todayComplete: !truncated || oldest < today,
    yesterday: alarms.filter((a) => {
      const t = new Date(a.occurred_at).getTime();
      return t >= yesterday && t < today;
    }).length,
    yesterdayComplete: !truncated || oldest < yesterday,
    hourly,
  };
}

export default function DashboardPage() {
  const { devices, geofences, alarms, alarmsTruncated, loaded } = useAppData();
  const navigate = useNavigate();
  const now = useNow();

  const counts = countByStatus(devices);
  const out = counts.working + counts.paused + counts.no_signal;
  const alerts = alertCounts(alarms, alarmsTruncated, now);
  const maxHourly = Math.max(1, ...alerts.hourly);
  const inAField = devices.filter((d) => fieldsContaining(d, geofences).length > 0);
  const withRoute = devices.filter((d) => d.route !== null).length;

  const summary =
    devices.length === 0
      ? `${formatHeaderDate(now)}. No machines yet.`
      : `${formatHeaderDate(now)}. ${countWord(out)} of ${countWord(devices.length, true)} ${plural(devices.length, 'machine is', 'machines are')} out.`;

  const machineRows = [...devices]
    .sort((a, b) => STATUS_RANK[machineStatus(a)] - STATUS_RANK[machineStatus(b)] || a.name.localeCompare(b.name))
    .slice(0, 8);

  return (
    <>
      <PageHeader
        title="Dashboard"
        summary={loaded ? summary : formatHeaderDate(now)}
        actions={
          <Button variant="primary" icon={<PlusIcon />} onClick={() => navigate('/machines?add=1')}>
            Add machine
          </Button>
        }
      />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        {loaded && devices.length === 0 && geofences.length === 0 && (
          <EmptyState
            title="Nothing to track yet."
            action={
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={() => navigate('/machines?add=1')}>
                  Add a machine
                </Button>
                <Button size="sm" onClick={() => navigate('/fields')}>
                  Draw a field
                </Button>
              </div>
            }
          >
            Add a machine, draw a field around the area it works in, then give the machine a route
            and start the simulation. Alerts appear here when it enters or leaves the field.
          </EmptyState>
        )}

        <div className="grid grid-cols-[repeat(auto-fit,minmax(230px,1fr))] gap-4">
          <StatCard label="Machines out">
            <Figure value={out} unit={`of ${devices.length}`} />
            {devices.length > 0 && (
              <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
                {STATUS_ORDER.filter((s) => counts[s] > 0).map((s) => (
                  <div key={s} style={{ flex: counts[s], background: STATUS_COLORS[s] }} />
                ))}
              </div>
            )}
            <p className="m-0 text-[12.5px] text-muted">
              {counts.working} working, {counts.paused} paused, {counts.stopped} stopped
              {counts.no_signal > 0 && `, ${counts.no_signal} with no signal`}
            </p>
          </StatCard>

          <StatCard label="Alerts today">
            <div className="flex items-end justify-between gap-3">
              <Figure value={`${alerts.today.length}${alerts.todayComplete ? '' : '+'}`} />
              <div className="flex h-[30px] items-end gap-0.5" aria-hidden="true">
                {alerts.hourly.map((n, hour) => (
                  <span
                    key={hour}
                    title={`${String(hour).padStart(2, '0')}:00, ${n} ${plural(n, 'alert', 'alerts')}`}
                    className="w-[5px] rounded-[2px] bg-chart-bar"
                    style={{ height: `${Math.max((n / maxHourly) * 30, 3)}px`, opacity: n ? 1 : 0.35 }}
                  />
                ))}
              </div>
            </div>
            <p className="m-0 text-[12.5px] text-muted">
              {alerts.today.filter((a) => a.kind === 'enter').length} entered,{' '}
              {alerts.today.filter((a) => a.kind === 'exit').length} left,{' '}
              {alerts.today.filter((a) => a.kind !== 'enter' && a.kind !== 'exit').length} rule alerts
              {alerts.yesterdayComplete && `, ${alerts.yesterday} yesterday`}
            </p>
          </StatCard>

          <StatCard label="Machines in a field now">
            <Figure value={inAField.length} unit={`of ${devices.length}`} />
            <p className="m-0 text-[12.5px] text-muted">
              {geofences.length === 0
                ? 'No fields drawn yet.'
                : geofences
                    .map((g) => ({ g, n: machinesInside(g, devices).length }))
                    .filter(({ n }) => n > 0)
                    .slice(0, 3)
                    .map(({ g, n }) => `${g.name}: ${n}`)
                    .join(', ') || `None inside your ${geofences.length} ${plural(geofences.length, 'field', 'fields')}.`}
            </p>
          </StatCard>

          <StatCard label="Machines with a route">
            <Figure value={withRoute} unit={`of ${devices.length}`} />
            <p className="m-0 text-[12.5px] text-muted">
              {devices.length - withRoute === 0 ? (
                'Every machine can be simulated.'
              ) : (
                <>
                  {devices.length - withRoute} without a route.{' '}
                  <Link to="/routes" className="font-semibold text-primary-hover">
                    Draw routes
                  </Link>
                </>
              )}
            </p>
          </StatCard>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card
            title="Live map"
            padded={false}
            actions={
              <Link to="/map" className="text-[13.5px] font-semibold text-primary-hover no-underline hover:underline">
                Open live map
              </Link>
            }
          >
            <MapFrame
              frameClassName="h-[380px] flex-none border-t border-line"
              geofences={geofences}
              devices={devices}
              onSelectDevice={(id) => navigate(`/machines/${id}`)}
              label="Live map of machines and fields"
              overlay={<MapLegend />}
            />
          </Card>

          <Card
            title="Latest alerts"
            actions={
              <Link to="/alerts" className="text-[13.5px] font-semibold text-primary-hover no-underline hover:underline">
                All alerts
              </Link>
            }
          >
            {alarms.length === 0 ? (
              <p className="m-0 text-[13.5px] text-muted">
                No alerts yet. They appear when a machine enters or leaves a field.
              </p>
            ) : (
              <ul className="m-0 list-none p-0">
                {alarms.slice(0, 7).map((a) => (
                  <AlertRow key={a.id} alarm={a} />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card
            title="Machines"
            padded={false}
            actions={
              <Link to="/machines" className="text-[13.5px] font-semibold text-primary-hover no-underline hover:underline">
                All machines
              </Link>
            }
          >
            {devices.length === 0 ? (
              <p className="m-0 px-5 pb-5 text-[13.5px] text-muted">No machines yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13.5px] whitespace-nowrap">
                  <thead>
                    <tr className="border-y border-line bg-sunken text-[12.5px] text-muted">
                      <th className="px-5 py-2 font-medium">Machine</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium">Field now</th>
                      <th className="px-5 py-2 text-right font-medium">Last seen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {machineRows.map((d) => {
                      const fields = fieldsContaining(d, geofences);
                      return (
                        <tr key={d.id} className="border-b border-line-soft last:border-b-0">
                          <td className="px-5 py-[11px] font-semibold">
                            <Link to={`/machines/${d.id}`} className="text-ink no-underline hover:text-primary hover:underline">
                              {d.name}
                            </Link>
                          </td>
                          <td className="px-3 py-[11px]">
                            <StatusPill status={machineStatus(d)} />
                          </td>
                          <td className="px-3 py-[11px] text-ink-soft">
                            {d.last_lat === null ? (
                              <span className="text-muted">No position yet</span>
                            ) : fields.length ? (
                              fields.map((f) => f.name).join(', ')
                            ) : (
                              <span className="text-muted">Outside fields</span>
                            )}
                          </td>
                          <td className="px-5 py-[11px] text-right whitespace-nowrap text-muted">
                            {d.last_seen_at ? formatRelative(d.last_seen_at, now) : 'Never'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card
            title="Fields"
            actions={
              <Link to="/fields" className="text-[13.5px] font-semibold text-primary-hover no-underline hover:underline">
                All fields
              </Link>
            }
          >
            {geofences.length === 0 ? (
              <p className="m-0 text-[13.5px] text-muted">No fields yet. Draw one on the Fields page.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {geofences.slice(0, 7).map((g) => {
                  const inside = machinesInside(g, devices);
                  return (
                    <li key={g.id} className="flex items-center justify-between gap-3 border-t border-line-soft py-2.5 first:border-t-0">
                      <span className="font-semibold">{g.name}</span>
                      <span className="text-[12.5px] text-muted">
                        {inside.length === 0 ? 'Empty' : `${inside.length} ${plural(inside.length, 'machine', 'machines')} in`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
