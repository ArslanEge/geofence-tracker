import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import Button from '../components/Button';
import Card from '../components/Card';
import DatePicker from '../components/DatePicker';
import EmptyState from '../components/EmptyState';
import { DownloadIcon } from '../components/icons';
import InfoTip from '../components/InfoTip';
import { useAppData } from '../data/context';
import { useFetch } from '../data/useFetch';
import PageHeader from '../layout/PageHeader';
import * as api from '../lib/api';
import { dayKey, dayLabel, dayRange } from '../lib/days';
import { useDayParam } from '../data/useDayParam';
import { formatDistance, formatDuration } from '../lib/format';
import type { ReportRow } from '../lib/types';
import { useNow } from '../lib/useNow';

function speed(value: number | null): string {
  return value === null ? '—' : `${Math.round(value)} km/h`;
}

// The file the browser saves: "geofence-report-2027-01-01.csv", in the
// viewer's own calendar.
function fileName(since: Date): string {
  const y = since.getFullYear();
  const m = String(since.getMonth() + 1).padStart(2, '0');
  const d = String(since.getDate()).padStart(2, '0');
  return `geofence-report-${y}-${m}-${d}.csv`;
}

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const NUMERIC = 'px-3 py-[11px] text-right';

export default function ReportsPage() {
  const { token, reportError, devices, geofences } = useAppData();
  const now = useNow(60_000);
  // The account's first machine or field: no day before it can have data.
  const first = dayKey(
    new Date(Math.min(now.getTime(), ...[...devices, ...geofences].map((x) => new Date(x.created_at).getTime()))),
  );
  const [day, setDay] = useDayParam(first, now);
  const [downloading, setDownloading] = useState(false);
  const navigate = useNavigate();

  const report = useFetch(day, (t) => api.getDailyReport(t, dayRange(day)), day === dayKey(now) ? now.getTime() : 0);
  const rows: ReportRow[] = report.data?.machines ?? [];
  const label = dayLabel(day, now);

  // Totals for the footer row. Average speed, time in fields and fields
  // visited are left out: averages of averages, machine hours that overlap
  // and counts of the same field would read wrong.
  const sum = (pick: (r: ReportRow) => number) => rows.reduce((total, r) => total + pick(r), 0);
  const moved = rows.filter((r) => r.distance_m > 0).length;
  const topSpeed = rows.reduce<number | null>((max, r) => (r.max_speed_kmh !== null && (max === null || r.max_speed_kmh > max) ? r.max_speed_kmh : max), null);

  async function downloadCsv() {
    setDownloading(true);
    const range = dayRange(day);
    try {
      download(await api.getDailyReportCsv(token, range), fileName(range.since));
    } catch (err) {
      reportError(err, 'Could not download the report.');
    }
    setDownloading(false);
  }

  return (
    <>
      <PageHeader
        title="Daily report"
        actions={
          <>
            <DatePicker value={day} onChange={setDay} first={first} now={now} />
            <Button icon={<DownloadIcon />} disabled={downloading || rows.length === 0} onClick={downloadCsv}>
              Download CSV
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-5 p-5 lg:px-7 lg:pt-6 lg:pb-8">
        {report.data && rows.length === 0 ? (
          <EmptyState title="No machines yet.">The report has one line per machine once you add some.</EmptyState>
        ) : (
          <Card padded={false} title={label}>
            <div className="relative overflow-x-auto">
              <table className="w-full border-collapse text-left text-[13.5px] whitespace-nowrap">
                <thead>
                  <tr className="border-y border-line bg-sunken text-[12.5px] text-muted">
                    <th className="px-5 py-2 font-medium">Machine</th>
                    <th className="px-3 py-2 text-right font-medium">Distance</th>
                    <th className="px-3 py-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1">
                        Moving
                        <InfoTip label="Moving">Time in which the machine changed position between two reports.</InfoTip>
                      </span>
                    </th>
                    <th className="px-3 py-2 text-right font-medium">Average speed</th>
                    <th className="px-3 py-2 text-right font-medium">Top speed</th>
                    <th className="px-3 py-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1">
                        In fields
                        <InfoTip label="In fields">Time inside your fields while the machine was reporting. A machine that goes quiet stops counting at its last report.</InfoTip>
                      </span>
                    </th>
                    <th className="px-3 py-2 text-right font-medium">Fields</th>
                    <th className="px-3 py-2 text-right font-medium">Alerts</th>
                    <th className="px-5 py-2 text-right font-medium">
                      <span className="inline-flex items-center gap-1">
                        Rule breaks
                        <InfoTip label="Rule breaks">Alerts for going over a field's speed or stay limit, and for lost signal. Entering and leaving fields are not counted.</InfoTip>
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {report.loading && !report.data ? (
                    <tr>
                      <td colSpan={9} className="px-5 py-4 text-muted">
                        Loading
                      </td>
                    </tr>
                  ) : (
                    rows.map((r) => (
                      <tr
                        key={r.device_id}
                        onClick={(e) => {
                          if (!(e.target as HTMLElement).closest('a, button')) navigate(`/machines/${r.device_id}`);
                        }}
                        className={`cursor-pointer border-b border-line-soft last:border-b-0 hover:bg-sunken ${r.positions === 0 ? 'text-muted' : ''}`}
                      >
                        <td className="px-5 py-[11px]">
                          <Link to={`/machines/${r.device_id}`} className="font-semibold text-ink no-underline">
                            {r.device_name}
                          </Link>
                        </td>
                        <td className={NUMERIC}>{formatDistance(r.distance_m)}</td>
                        <td className={NUMERIC}>{formatDuration(r.moving_s)}</td>
                        <td className={NUMERIC}>{speed(r.avg_moving_speed_kmh)}</td>
                        <td className={NUMERIC}>{speed(r.max_speed_kmh)}</td>
                        <td className={NUMERIC}>{formatDuration(r.time_in_fields_s)}</td>
                        <td className={NUMERIC}>{r.fields_visited}</td>
                        <td className={NUMERIC}>{r.alerts}</td>
                        <td className={`px-5 py-[11px] text-right ${r.rule_breaks > 0 ? 'font-semibold text-danger-text' : ''}`}>
                          {r.rule_breaks}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {report.data && rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-line font-semibold">
                      <td className="px-5 py-[11px]">
                        Total <span className="ml-2 text-[12.5px] font-normal text-muted">{moved} of {rows.length} moved</span>
                      </td>
                      <td className={NUMERIC}>{formatDistance(sum((r) => r.distance_m))}</td>
                      <td className={NUMERIC}>{formatDuration(sum((r) => r.moving_s))}</td>
                      <td className={NUMERIC} />
                      <td className={NUMERIC}>{speed(topSpeed)}</td>
                      <td className={NUMERIC} />
                      <td className={NUMERIC} />
                      <td className={NUMERIC}>{sum((r) => r.alerts)}</td>
                      <td className="px-5 py-[11px] text-right">{sum((r) => r.rule_breaks)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
