import { useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import AlertRow from '../components/AlertRow';
import Card from '../components/Card';
import Button from '../components/Button';
import { RouteIcon, TrashIcon } from '../components/icons';
import EmptyState from '../components/EmptyState';
import SimControls from '../components/SimControls';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import { useDeleteMachine } from '../data/useDeletes';
import MoreMenu from '../components/MoreMenu';
import { useFetch } from '../data/useFetch';
import { useToasts } from '../feedback/toasts';
import PageHeader from '../layout/PageHeader';
import * as api from '../lib/api';
import { formatDistance, formatHectares, formatRelative, formatTime, startOfDay } from '../lib/format';
import { fieldNow, routeLengthM } from '../lib/geo';
import FieldNowText from '../components/FieldNow';
import { KIND_LABELS } from '../lib/machines';
import { machineStatus } from '../lib/status';
import type { GeoJSONLineString, GeoJSONPolygon } from '../lib/types';
import { useNow } from '../lib/useNow';
import MapBanner from '../map/MapBanner';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';
import EditMachineForm from './machine/EditMachineForm';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

function Muted({ children }: { children: ReactNode }) {
  return <span className="font-normal text-muted">{children}</span>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line-soft py-2.5 first:border-t-0">
      <dt className="text-[13.5px] text-muted">{label}</dt>
      <dd className="m-0 text-right text-[13.5px] font-medium">{children}</dd>
    </div>
  );
}

export default function MachinePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { devices, geofences, alarms, loaded, setRoute } = useAppData();
  const deleteMachine = useDeleteMachine();
  const toasts = useToasts();
  const now = useNow();
  const [editing, setEditing] = useState(false);

  // Drawing the route happens on this page's map. ?draw=1 starts it, so
  // "Draw route" links elsewhere open the machine ready to draw.
  const [params, setParams] = useSearchParams();
  const drawing = params.get('draw') === '1';
  const [pending, setPending] = useState<GeoJSONLineString | null>(null);
  const [saving, setSaving] = useState(false);

  function startDrawing() {
    setPending(null);
    setParams({ draw: '1' }, { replace: true });
  }

  function stopDrawing() {
    setParams({}, { replace: true });
  }

  function handleDrawn(shape: GeoJSONPolygon | GeoJSONLineString) {
    if (shape.type !== 'LineString') return;
    setPending(shape);
    stopDrawing();
  }
  const minute = useNow(60_000);

  // The field ground it worked today, cut to the fields on the server;
  // fetched again once a minute while the page is open.
  const worked = useFetch(
    id ? `${id}/coverage` : null,
    (token) => api.getMachineCoverage(token, id as string, { since: startOfDay(new Date()), until: new Date() }),
    minute.getTime(),
  );

  const device = devices.find((d) => d.id === id);

  if (!device) {
    return (
      <>
        <PageHeader title="Machine" />
        <div className="p-5 lg:p-7">
          {loaded && (
            <EmptyState
              title="This machine does not exist or was deleted."
              action={
                <Link to="/machines" className="font-semibold text-link">
                  Back to machines
                </Link>
              }
            />
          )}
        </div>
      </>
    );
  }

  const status = machineStatus(device);
  const reported = device.last_lat !== null && device.last_lon !== null;
  const machineAlerts = alarms.filter((a) => a.device_id === device.id);

  async function saveRoute() {
    if (!device || !pending) return;
    setSaving(true);
    if (await setRoute(device.id, pending)) {
      toasts.success(`Route saved for ${device.name}.`);
      setPending(null);
    }
    setSaving(false);
  }

  return (
    <>
      <PageHeader
        title={device.name}
        actions={
          <div className="flex items-center gap-2">
            <SimControls device={device} size="md" drawLink={false} />
            <MoreMenu
              label="More actions for this machine"
              items={[
                {
                  label: 'Delete machine',
                  icon: <TrashIcon />,
                  danger: true,
                  onSelect: async () => {
                    if (await deleteMachine(device)) navigate('/machines');
                  },
                },
              ]}
            />
          </div>
        }
      />

      <div className="grid gap-4 p-5 lg:px-7 lg:pt-6 lg:pb-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card
          padded={false}
          title="Position and route"
          actions={
            <>
              {/* The number reads at any zoom, also where a narrow machine's
                  worked strip is only a pixel or two on the map. */}
              {worked.data && (
                <span className="text-[13px] text-muted">
                  {worked.data.worked_ha > 0 ? (
                    <>
                      Worked today: <span className="font-semibold text-ink">{formatHectares(worked.data.worked_ha)}</span>
                    </>
                  ) : (
                    'No field work today'
                  )}
                </span>
              )}
              <Button size="sm" icon={<RouteIcon />} disabled={drawing || pending !== null} onClick={startDrawing}>
                {device.route ? 'Redraw route' : 'Draw route'}
              </Button>
            </>
          }
        >
          <MapFrame
            frameClassName="min-h-[440px] flex-1 border-t border-line"
            geofences={geofences}
            devices={[device]}
            selectedDeviceId={device.id}
            fitTo="selected"
            // While a route is being drawn or checked, the map shows only what
            // it is drawn against: field outlines, the machine and its route.
            workedArea={drawing || pending ? null : (worked.data?.worked_area ?? null)}
            outlineFields={drawing || pending !== null}
            drawMode={drawing ? 'linestring' : null}
            pendingShape={pending}
            onShapeDrawn={handleDrawn}
            label={`Map of ${device.name}`}
            overlay={
              <>
                <MapLegend worked={worked.data?.worked_area && !drawing && !pending ? 'Worked today' : undefined} />
                {drawing ? (
                  <MapBanner>
                    <span>Click to add points to the route. Double-click the last point to finish.</span>
                    <Button size="sm" onClick={stopDrawing}>
                      Cancel
                    </Button>
                  </MapBanner>
                ) : pending ? (
                  <MapBanner>
                    <span>New route: {formatDistance(routeLengthM(pending))}.</span>
                    <Button size="sm" variant="primary" disabled={saving} onClick={saveRoute}>
                      Save route
                    </Button>
                    <Button size="sm" onClick={() => setPending(null)}>
                      Discard
                    </Button>
                  </MapBanner>
                ) : (
                  !reported && (
                  <MapBanner>
                    <span>
                      No position yet.{' '}
                      {device.route ? 'Press Start to drive its route.' : 'Draw a route, then press Start.'}
                    </span>
                  </MapBanner>
                  )
                )}
              </>
            }
          />
        </Card>

        <div className="flex flex-col gap-4">
          <Card
            title="Details"
            actions={
              !editing && (
                <Button size="sm" onClick={() => setEditing(true)}>
                  Edit
                </Button>
              )
            }
          >
            {editing ? (
              <EditMachineForm device={device} onDone={() => setEditing(false)} />
            ) : (
              <>
                <dl className="m-0">
                  <Row label="Status">
                    <StatusPill status={status} />
                  </Row>
                  <Row label="Kind">{KIND_LABELS[device.kind]}</Row>
                  <Row label="Working width">{device.working_width_m} m</Row>
                  <Row label="Simulation speed">{device.sim_speed_kmh} km/h</Row>
                  <Row label="Speed now">
                    {!reported ? (
                      <Muted>Not reported yet</Muted>
                    ) : status === 'no_signal' ? (
                      <Muted>Unknown</Muted>
                    ) : status === 'working' && device.last_speed_kmh !== null ? (
                      `${Math.round(device.last_speed_kmh)} km/h`
                    ) : (
                      <Muted>Not moving</Muted>
                    )}
                  </Row>
                  <Row label="Field now">
                    {!reported ? <Muted>Not reported yet</Muted> : <FieldNowText value={fieldNow(device, geofences)} />}
                  </Row>
                  <Row label="Last position">
                    {reported ? (
                      `${(device.last_lat as number).toFixed(5)}, ${(device.last_lon as number).toFixed(5)}`
                    ) : (
                      <Muted>Not reported yet</Muted>
                    )}
                  </Row>
                  <Row label="Last seen">
                    {device.last_seen_at ? `${formatTime(device.last_seen_at)} (${formatRelative(device.last_seen_at, now)})` : 'Never'}
                  </Row>
                  <Row label="Route">
                    {device.route ? (
                      formatDistance(routeLengthM(device.route))
                    ) : (
                      <Muted>No route yet</Muted>
                    )}
                  </Row>
                  <Row label="Added">{dateFormat.format(new Date(device.created_at))}</Row>
                </dl>
                <div className="mt-4">
                  <Link to={`/history?machine=${device.id}`} className="text-[13.5px] font-semibold text-link">
                    Show history
                  </Link>
                </div>
              </>
            )}
          </Card>

          <Card title="Alerts for this machine">
            {machineAlerts.length === 0 ? (
              <p className="m-0 text-[13.5px] text-muted">No alerts for this machine yet.</p>
            ) : (
              <ul className="m-0 list-none p-0">
                {machineAlerts.slice(0, 8).map((a) => (
                  <AlertRow key={a.id} alarm={a} linked={false} />
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
