import { useState } from 'react';
import { Link } from 'react-router';
import Button from '../components/Button';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { useAppData } from '../data/context';
import { useFetch } from '../data/useFetch';
import PageHeader from '../layout/PageHeader';
import * as api from '../lib/api';
import { describeActivity } from '../lib/activity';
import { formatDayLabel, formatTime } from '../lib/format';
import type { ActivityEntry } from '../lib/types';

const PAGE = 50;

function groupByDay(entries: ActivityEntry[]): { label: string; items: ActivityEntry[] }[] {
  const groups: { label: string; items: ActivityEntry[] }[] = [];
  for (const e of entries) {
    const label = formatDayLabel(e.occurred_at);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(e);
    else groups.push({ label, items: [e] });
  }
  return groups;
}

export default function ActivityPage() {
  const { token, devices, geofences, reportError } = useAppData();
  const first = useFetch('first', (t) => api.listActivity(t, PAGE));
  const [older, setOlder] = useState<ActivityEntry[]>([]);
  const [olderDone, setOlderDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const entries = [...(first.data ?? []), ...older];
  const more = !olderDone && (older.length > 0 || (first.data?.length ?? 0) === PAGE);

  async function loadOlder() {
    const last = entries[entries.length - 1];
    if (!last) return;
    setBusy(true);
    try {
      const next = await api.listActivity(token, PAGE, last.occurred_at);
      setOlder((prev) => [...prev, ...next]);
      if (next.length < PAGE) setOlderDone(true);
    } catch (err) {
      reportError(err, 'Could not load older entries.');
    }
    setBusy(false);
  }

  // Link a name only while the machine or field still exists.
  function linkFor(e: ActivityEntry): string | null {
    if (!e.subject_id) return null;
    if (e.subject_type === 'machine' && devices.some((d) => d.id === e.subject_id)) return `/machines/${e.subject_id}`;
    if (e.subject_type === 'field' && geofences.some((g) => g.id === e.subject_id)) return `/fields/${e.subject_id}`;
    return null;
  }

  return (
    <>
      <PageHeader title="Activity log" />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        {first.data && entries.length === 0 ? (
          <EmptyState title="Nothing here yet.">
            Adding machines, drawing fields and routes, starting the simulation and changing rules all show up here.
          </EmptyState>
        ) : (
          <Card title="Activity">
            {first.loading ? (
              <p className="m-0 text-[13.5px] text-muted">Loading</p>
            ) : (
              <div className="flex flex-col gap-5">
                {groupByDay(entries).map((group) => (
                  <section key={group.label}>
                    <h3 className="m-0 mb-1 text-[13.5px] font-semibold text-ink-soft">{group.label}</h3>
                    <ul className="m-0 list-none p-0">
                      {group.items.map((e) => {
                        const sentence = describeActivity(e);
                        const to = linkFor(e);
                        return (
                          <li key={e.id} className="flex items-baseline gap-3 border-t border-line-soft py-2.5 first:border-t-0 text-[13.5px]">
                            <time dateTime={e.occurred_at} className="w-12 shrink-0 text-[12.5px] text-muted">
                              {formatTime(e.occurred_at)}
                            </time>
                            <span className="min-w-0 flex-1">
                              {sentence.before}
                              {sentence.name && ' '}
                              {sentence.name &&
                                (to ? (
                                  <Link to={to} className="font-semibold text-ink no-underline hover:text-link hover:underline">
                                    {sentence.name}
                                  </Link>
                                ) : (
                                  <span className="font-semibold">{sentence.name}</span>
                                ))}
                              {sentence.after}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                ))}
                {more && (
                  <div>
                    <Button size="sm" disabled={busy} onClick={loadOlder}>
                      {busy ? 'Loading' : 'Show older'}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
