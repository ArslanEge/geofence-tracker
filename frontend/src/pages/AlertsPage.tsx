import { useState } from 'react';
import { Link } from 'react-router';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { ChevronRightIcon } from '../components/icons';
import Select from '../components/Select';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { ALERT_COLORS, ALERT_LABELS, ALERT_TEXT_COLORS, describeAlertAction } from '../lib/alerts';
import { formatDayLabel, formatTime } from '../lib/format';
import type { Alarm, AlarmKind } from '../lib/types';

const KIND_FILTERS: (AlarmKind | 'all')[] = ['all', 'enter', 'exit', 'speed', 'max_stay', 'no_signal'];

function groupByDay(alarms: Alarm[]): { label: string; items: Alarm[] }[] {
  const groups: { label: string; items: Alarm[] }[] = [];
  for (const a of alarms) {
    const label = formatDayLabel(a.occurred_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(a);
    else groups.push({ label, items: [a] });
  }
  return groups;
}

const byName = <T extends { name: string }>(items: T[]) => [...items].sort((a, b) => a.name.localeCompare(b.name));

export default function AlertsPage() {
  const { alarms, alarmsTruncated, devices, geofences, loaded } = useAppData();
  const [kind, setKind] = useState<AlarmKind | 'all'>('all');
  const [machine, setMachine] = useState('all');
  const [field, setField] = useState('all');

  const shown = alarms.filter(
    (a) =>
      (kind === 'all' || a.kind === kind) &&
      (machine === 'all' || a.device_id === machine) &&
      (field === 'all' || a.geofence_id === field),
  );

  return (
    <>
      <PageHeader
        title="Alerts"
      />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        {loaded && alarms.length === 0 ? (
          <EmptyState title="No alerts yet.">
            An alert is raised when a machine enters or leaves one of your fields. Draw a field,
            give a machine a route through it and start the simulation.
          </EmptyState>
        ) : (
          <Card
            title="All alerts"
            actions={
              <>
                <div role="group" aria-label="Filter by kind" className="flex max-w-full overflow-x-auto rounded-md border border-line text-[12.5px]">
                  {KIND_FILTERS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                      className={`shrink-0 border-l border-line px-2.5 py-1.5 whitespace-nowrap first:border-l-0 ${
                        kind === k ? 'bg-primary-soft font-semibold text-on-primary-soft' : 'bg-surface text-ink-soft hover:bg-sunken'
                      }`}
                    >
                      {k === 'all' ? 'All' : ALERT_LABELS[k]}
                    </button>
                  ))}
                </div>
                <Select
                  size="sm"
                  aria-label="Machine"
                  value={machine}
                  onValueChange={setMachine}
                  options={[{ value: 'all', label: 'All machines' }, ...byName(devices).map((d) => ({ value: d.id, label: d.name }))]}
                />
                <Select
                  size="sm"
                  aria-label="Field"
                  value={field}
                  onValueChange={setField}
                  options={[{ value: 'all', label: 'All fields' }, ...byName(geofences).map((g) => ({ value: g.id, label: g.name }))]}
                />
              </>
            }
          >
            {shown.length === 0 ? (
              <p className="m-0 text-[13.5px] text-muted">No alerts match these filters.</p>
            ) : (
              <div className="flex flex-col gap-5">
                {groupByDay(shown).map((group) => (
                  <section key={group.label}>
                    <h3 className="m-0 mb-1 text-[13.5px] font-semibold text-ink-soft">{group.label}</h3>
                    <ul className="m-0 list-none p-0">
                      {group.items.map((a) => (
                        <li key={a.id} className="border-t border-line-soft first:border-t-0">
                          <Link
                            to={`/machines/${a.device_id}`}
                            className="group -mx-2.5 flex items-center gap-3 rounded-md px-2.5 py-2.5 text-ink no-underline transition-colors duration-[120ms] hover:bg-sunken"
                          >
                            <time dateTime={a.occurred_at} className="w-12 shrink-0 text-[12.5px] text-muted">
                              {formatTime(a.occurred_at)}
                            </time>
                            {/* A fixed-width slot keeps the sentences in one column;
                                the pill itself is only as wide as its label. */}
                            <span className="w-[124px] shrink-0">
                              <span
                                className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-semibold"
                                style={{
                                  background: `color-mix(in srgb, ${ALERT_COLORS[a.kind]} 14%, transparent)`,
                                  color: ALERT_TEXT_COLORS[a.kind],
                                }}
                              >
                                <span className="size-1.5 rounded-full" style={{ background: ALERT_COLORS[a.kind] }} />
                                {ALERT_LABELS[a.kind]}
                              </span>
                            </span>
                            <span className="min-w-0 flex-1 text-[13.5px]">
                              <span className="font-semibold">{a.device_name}</span> {describeAlertAction(a)}
                            </span>
                            <ChevronRightIcon className="shrink-0 text-muted opacity-0 transition-opacity duration-[120ms] group-hover:opacity-100 group-focus-visible:opacity-100" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {alarmsTruncated && (
              <p className="m-0 mt-4 text-[12.5px] text-muted">
                {kind === 'all' && machine === 'all' && field === 'all'
                  ? `Showing the latest ${alarms.length} alerts. Older ones are not loaded.`
                  : `Filtered from the latest ${alarms.length} alerts. Older ones are not loaded.`}
              </p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
