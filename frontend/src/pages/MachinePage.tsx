import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import AlertRow from '../components/AlertRow';
import Card from '../components/Card';
import ConfirmButton from '../components/ConfirmButton';
import EmptyState from '../components/EmptyState';
import SimControls from '../components/SimControls';
import StatusPill from '../components/StatusPill';
import { useAppData } from '../data/context';
import PageHeader from '../layout/PageHeader';
import { formatRelative, formatTime } from '../lib/format';
import { fieldsContaining } from '../lib/geo';
import { machineStatus, STATUS_LABELS } from '../lib/status';
import { useNow } from '../lib/useNow';
import MapFrame from '../map/MapFrame';
import MapLegend from '../map/MapLegend';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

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
  const { devices, geofences, alarms, deleteDevice, loaded } = useAppData();
  const now = useNow();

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
                <Link to="/machines" className="font-semibold text-primary-hover">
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
  const fields = fieldsContaining(device, geofences);
  const machineAlerts = alarms.filter((a) => a.device_id === device.id);
  const where =
    device.last_lat === null ? 'No position yet' : fields.length ? `In ${fields.map((f) => f.name).join(', ')}` : 'Outside fields';

  return (
    <>
      <PageHeader
        title={device.name}
        summary={`${STATUS_LABELS[status]}. ${where}.${device.last_seen_at ? ` Last seen ${formatRelative(device.last_seen_at, now)}.` : ''}`}
        actions={<SimControls device={device} size="md" />}
      />

      <div className="grid gap-4 p-5 lg:px-7 lg:pt-6 lg:pb-8 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card padded={false} title="Position and route">
          <MapFrame
            frameClassName="h-[440px] flex-none border-t border-line"
            geofences={geofences}
            devices={[device]}
            selectedDeviceId={device.id}
            fitTo="selected"
            label={`Map of ${device.name}`}
            overlay={<MapLegend />}
          />
        </Card>

        <div className="flex flex-col gap-4">
          <Card title="Details">
            <dl className="m-0">
              <Row label="Status">
                <StatusPill status={status} />
              </Row>
              <Row label="Field now">{device.last_lat === null ? '—' : fields.length ? fields.map((f) => f.name).join(', ') : 'Outside fields'}</Row>
              <Row label="Last position">
                {device.last_lat !== null && device.last_lon !== null
                  ? `${device.last_lat.toFixed(5)}, ${device.last_lon.toFixed(5)}`
                  : '—'}
              </Row>
              <Row label="Last seen">
                {device.last_seen_at ? `${formatTime(device.last_seen_at)} (${formatRelative(device.last_seen_at, now)})` : 'Never'}
              </Row>
              <Row label="Route">
                {device.route ? (
                  <span className="flex gap-3">
                    {device.route.coordinates.length} points
                    <Link to={`/routes?machine=${device.id}`} className="text-primary-hover">
                      Change
                    </Link>
                  </span>
                ) : (
                  <Link to={`/routes?machine=${device.id}`} className="text-primary-hover">
                    Draw route
                  </Link>
                )}
              </Row>
              <Row label="Added">{dateFormat.format(new Date(device.created_at))}</Row>
            </dl>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <Link to={`/history?machine=${device.id}`} className="text-[13.5px] font-semibold text-primary-hover">
                Show history
              </Link>
              <ConfirmButton
                label="Delete machine"
                confirmLabel="Confirm delete"
                onConfirm={async () => {
                  if (await deleteDevice(device.id)) navigate('/machines');
                }}
              />
            </div>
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
