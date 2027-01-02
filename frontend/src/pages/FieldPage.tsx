import { Link, useNavigate, useParams } from 'react-router';
import Card from '../components/Card';
import DatePicker from '../components/DatePicker';
import EmptyState from '../components/EmptyState';
import { TrashIcon } from '../components/icons';
import MoreMenu from '../components/MoreMenu';
import { useAppData } from '../data/context';
import { useDayParam } from '../data/useDayParam';
import { useDeleteField } from '../data/useDeletes';
import { useFetch } from '../data/useFetch';
import PageHeader from '../layout/PageHeader';
import * as api from '../lib/api';
import { dayKey, dayPhrase, dayRange } from '../lib/days';
import { formatDuration, formatHectares, plural } from '../lib/format';
import { machinesInside } from '../lib/geo';
import { useNow } from '../lib/useNow';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';
import HourlyStrip from './field/HourlyStrip';
import RulesForm from './field/RulesForm';
import VisitsCard from './field/VisitsCard';

export default function FieldPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { geofences, devices, loaded } = useAppData();
  const deleteField = useDeleteField();
  const now = useNow(60_000);

  const field = geofences.find((g) => g.id === id);
  // Nothing can have happened in a field before it was drawn.
  const first = dayKey(field ? new Date(field.created_at) : now);
  const [day, setDay] = useDayParam(first, now);
  const isToday = day === dayKey(now);

  // Today's figures are fetched again once a minute; a past day is fixed.
  const key = field ? `${field.id}/${day}` : null;
  const version = isToday ? now.getTime() : 0;
  const coverage = useFetch(key, (token) => api.getFieldCoverage(token, id, dayRange(day)), version);
  const activity = useFetch(key, (token) => api.getFieldActivity(token, id, dayRange(day)), version);
  const range = dayRange(day, now);

  if (!field) {
    return (
      <>
        <PageHeader title="Field" />
        <div className="p-5 lg:p-7">
          {loaded && (
            <EmptyState
              title="This field does not exist or was deleted."
              action={
                <Link to="/fields" className="font-semibold text-link">
                  Back to fields
                </Link>
              }
            />
          )}
        </div>
      </>
    );
  }

  // Live markers only on today's map: on a past day they would mix where
  // machines are now into that day's worked ground. No-signal machines are
  // not known to be here.
  const inside = isToday ? machinesInside(field, devices.filter((d) => d.status !== 'no_signal')) : [];
  const phrase = dayPhrase(day, now);
  const worked = coverage.data;
  const share = worked && worked.area_ha > 0 ? Math.min(100, (worked.worked_ha / worked.area_ha) * 100) : 0;

  return (
    <>
      <PageHeader
        title={field.name}
        actions={
          <>
            <DatePicker value={day} onChange={setDay} first={first} now={now} />
            <MoreMenu
              label="More actions for this field"
              items={[
                {
                  label: 'Delete field',
                  icon: <TrashIcon />,
                  danger: true,
                  onSelect: async () => {
                    if (await deleteField(field)) navigate('/fields');
                  },
                },
              ]}
            />
          </>
        }
      />

      <div className="grid gap-4 p-5 lg:px-7 lg:pt-6 lg:pb-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card padded={false} title={`Worked ${phrase}`}>
          <div className="px-5 pb-4">
            {worked ? (
              <>
                <p className="m-0 text-[13.5px] text-muted">
                  <span className="text-[26px] leading-none font-bold text-ink">{formatHectares(worked.worked_ha)}</span>{' '}
                  of {formatHectares(worked.area_ha)} ({Math.round(share)}%)
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-line-soft">
                  <div className="h-full rounded-full bg-working" style={{ width: `${share}%` }} />
                </div>
                <p className="m-0 mt-2 text-[12.5px] text-muted">
                  Every track a machine drove in the field, as wide as the machine's working width.
                </p>
              </>
            ) : (
              <p className="m-0 text-[13.5px] text-muted">{coverage.loading ? 'Working out the coverage' : 'No coverage data.'}</p>
            )}
          </div>
          <MapFrame
            frameClassName="min-h-[420px] flex-1 border-t border-line"
            geofences={[field]}
            devices={inside}
            highlightFieldId={field.id}
            showRoutes={false}
            workedArea={worked?.worked_area ?? null}
            label={`Map of ${field.name}`}
            overlay={<MapLegend statuses={isToday} routes={false} worked="Worked" />}
          />
        </Card>

        <div className="flex flex-col gap-4">
          <Card title="Rules">
            {/* key: start from the saved values again after a save. */}
            <RulesForm key={`${field.speed_limit_kmh}/${field.max_stay_minutes}`} field={field} />
          </Card>

          {/* Takes the rest of the column, so both columns end at the same line. */}
          <Card title={`Machines ${phrase}`} className="flex-1">
            {!activity.data ? (
              <p className="m-0 text-[13.5px] text-muted">{activity.loading ? 'Loading' : 'No data.'}</p>
            ) : activity.data.machines.length === 0 ? (
              <p className="m-0 text-[13.5px] text-muted">No machine was in this field.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {activity.data.machines.map((m) => (
                  <li key={m.device_id} className="flex items-baseline justify-between gap-3 border-t border-line-soft py-2.5 first:border-t-0 text-[13.5px]">
                    <Link to={`/machines/${m.device_id}`} className="font-semibold text-ink no-underline hover:text-link hover:underline">
                      {m.device_name}
                    </Link>
                    <span className="text-right text-muted">
                      <span className="font-semibold text-ink">{formatDuration(m.time_inside_s)}</span>, {m.visits}{' '}
                      {plural(m.visits, 'visit', 'visits')}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Busy hours" className="xl:col-span-2">
          {activity.data ? (
            <HourlyStrip slots={activity.data.hourly} visits={activity.data.visits} now={now} />
          ) : (
            <p className="m-0 text-[13.5px] text-muted">{activity.loading ? 'Loading' : 'No data.'}</p>
          )}
        </Card>

        <VisitsCard key={key} visits={activity.data?.visits ?? null} loading={activity.loading} day={range.since} now={now} />
      </div>
    </>
  );
}
