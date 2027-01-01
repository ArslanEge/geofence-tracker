import { useState } from 'react';
import { Link } from 'react-router';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { ALERT_COLORS, ALERT_LABELS, describeAlertAction } from '../lib/alerts';
import { countWord, formatDayLabel, formatTime, plural, startOfDay } from '../lib/format';
import type { Alarm, AlarmKind } from '../lib/types';
import { useNow } from '../lib/useNow';

const KIND_FILTERS: (AlarmKind | 'all')[] = ['all', 'enter', 'exit', 'speed', 'max_stay', 'no_signal'];

const PILL_TEXT: Record<AlarmKind, string> = {
  enter: '#166534',
  exit: '#92400E',
  speed: '#B91C1C',
  max_stay: '#B91C1C',
  no_signal: '#B91C1C',
};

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

const selectClass =
  'h-9 rounded-md border border-line bg-surface px-2.5 text-[13.5px] text-ink outline-none focus:border-primary';

export default function AlertsPage() {
  const { alarms, alarmsTruncated, devices, geofences, loaded } = useAppData();
  const [kind, setKind] = useState<AlarmKind | 'all'>('all');
  const [machine, setMachine] = useState('all');
  const [field, setField] = useState('all');

  const now = useNow(60_000);
  const today = startOfDay(now).getTime();
  const todayCount = alarms.filter((a) => new Date(a.occurred_at).getTime() >= today).length;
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
        summary={
          alarms.length === 0
            ? 'No alerts yet.'
            : `${countWord(todayCount)} ${plural(todayCount, 'alert', 'alerts')} today.`
        }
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
                <div role="group" aria-label="Filter by kind" className="flex overflow-hidden rounded-md border border-line text-[12.5px]">
                  {KIND_FILTERS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={kind === k}
                      onClick={() => setKind(k)}
                      className={`border-l border-line px-2.5 py-1.5 first:border-l-0 ${
                        kind === k ? 'bg-primary-soft font-semibold text-on-primary-soft' : 'bg-surface text-ink-soft hover:bg-sunken'
                      }`}
                    >
                      {k === 'all' ? 'All' : ALERT_LABELS[k]}
                    </button>
                  ))}
                </div>
                <label className="sr-only" htmlFor="alert-machine">
                  Machine
                </label>
                <select id="alert-machine" value={machine} onChange={(e) => setMachine(e.target.value)} className={selectClass}>
                  <option value="all">All machines</option>
                  {devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <label className="sr-only" htmlFor="alert-field">
                  Field
                </label>
                <select id="alert-field" value={field} onChange={(e) => setField(e.target.value)} className={selectClass}>
                  <option value="all">All fields</option>
                  {geofences.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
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
                        <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line-soft py-2.5 first:border-t-0">
                          <time dateTime={a.occurred_at} className="w-12 shrink-0 text-[12.5px] text-muted">
                            {formatTime(a.occurred_at)}
                          </time>
                          <span
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-semibold"
                            style={{ background: `${ALERT_COLORS[a.kind]}1F`, color: PILL_TEXT[a.kind] }}
                          >
                            <span className="size-1.5 rounded-full" style={{ background: ALERT_COLORS[a.kind] }} />
                            {ALERT_LABELS[a.kind]}
                          </span>
                          <span className="min-w-0 flex-1 text-[13.5px]">
                            <Link to={`/machines/${a.device_id}`} className="font-semibold text-ink no-underline hover:text-primary hover:underline">
                              {a.device_name}
                            </Link>{' '}
                            {describeAlertAction(a)}
                          </span>
                          <Link
                            to={`/history?machine=${a.device_id}`}
                            className="shrink-0 text-[12.5px] font-semibold text-primary-hover no-underline hover:underline"
                          >
                            History
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            )}
            {alarmsTruncated && (
              <p className="m-0 mt-4 text-[12.5px] text-muted">Showing the latest {alarms.length} alerts.</p>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
