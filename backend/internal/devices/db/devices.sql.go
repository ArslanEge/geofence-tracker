// Code generated to match sqlc's output for queries/devices.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/geo"
)

// deviceColumns is the column list every query below returns, in the order
// scanDevice expects. The route comes back as GeoJSON text (or NULL).
const deviceColumns = `id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at,
       kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
       ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress`

// rowScanner is satisfied by both pgx.Row (single row) and pgx.Rows (one
// row of a result set), so scanDevice works for both.
type rowScanner interface {
	Scan(dest ...any) error
}

func scanDevice(row rowScanner) (Device, error) {
	var d Device
	var route *string
	err := row.Scan(&d.ID, &d.UserID, &d.Name, &route, &d.SimStatus,
		&d.LastLat, &d.LastLon, &d.LastSeenAt, &d.CreatedAt,
		&d.Kind, &d.WorkingWidthM, &d.SimSpeedKmh, &d.LastSpeedKmh, &d.LastHeadingDeg, &d.RouteProgress)
	if err != nil {
		return d, err
	}
	if route != nil {
		d.Route = json.RawMessage(*route)
	}
	d.Status = StatusOf(d.SimStatus, d.LastSeenAt, time.Now())
	return d, nil
}

const createDevice = `
INSERT INTO devices (user_id, name)
VALUES ($1, $2)
RETURNING ` + deviceColumns

func (q *Queries) CreateDevice(ctx context.Context, userID uuid.UUID, name string) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, createDevice, userID, name))
}

const listDevicesByUser = `
SELECT ` + deviceColumns + `
FROM devices
WHERE user_id = $1
ORDER BY created_at DESC
`

func (q *Queries) ListDevicesByUser(ctx context.Context, userID uuid.UUID) ([]Device, error) {
	return q.queryDevices(ctx, listDevicesByUser, userID)
}

const listAllDevices = `
SELECT ` + deviceColumns + `
FROM devices
`

// ListAllDevices is not scoped to a user. It is only used at backend
// startup to re-publish every device's simulation state to the simulator.
func (q *Queries) ListAllDevices(ctx context.Context) ([]Device, error) {
	return q.queryDevices(ctx, listAllDevices)
}

func (q *Queries) queryDevices(ctx context.Context, query string, args ...any) ([]Device, error) {
	rows, err := q.db.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	devices := []Device{}
	for rows.Next() {
		d, err := scanDevice(rows)
		if err != nil {
			return nil, err
		}
		devices = append(devices, d)
	}
	return devices, rows.Err()
}

const getDevice = `
SELECT ` + deviceColumns + `
FROM devices
WHERE id = $1 AND user_id = $2
`

func (q *Queries) GetDevice(ctx context.Context, id, userID uuid.UUID) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, getDevice, id, userID))
}

const deleteDevice = `
DELETE FROM devices
WHERE id = $1 AND user_id = $2
`

func (q *Queries) DeleteDevice(ctx context.Context, id, userID uuid.UUID) error {
	tag, err := q.db.Exec(ctx, deleteDevice, id, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}

const setDeviceRoute = `
UPDATE devices
SET route = ST_SetSRID(ST_GeomFromGeoJSON($3), 4326)
WHERE id = $1 AND user_id = $2
RETURNING ` + deviceColumns

// SetDeviceRoute stores a GeoJSON LineString as the device's route. The
// column is GEOMETRY(LINESTRING), so Postgres itself rejects any other
// geometry type.
func (q *Queries) SetDeviceRoute(ctx context.Context, id, userID uuid.UUID, routeGeoJSON string) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, setDeviceRoute, id, userID, routeGeoJSON))
}

const setDeviceSimStatus = `
UPDATE devices
SET sim_status = $3, signal_lost_at = NULL
WHERE id = $1 AND user_id = $2
RETURNING ` + deviceColumns

// SetDeviceSimStatus also clears signal_lost_at, so a machine that is
// started again gets a fresh no-signal alert if it goes quiet again.
func (q *Queries) SetDeviceSimStatus(ctx context.Context, id, userID uuid.UUID, status string) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, setDeviceSimStatus, id, userID, status))
}

const updateDevicePosition = `
WITH prev AS (
    SELECT signal_lost_at FROM devices WHERE id = $1
)
UPDATE devices d
SET last_lat = $2, last_lon = $3, last_seen_at = $4,
    last_speed_kmh = $5,
    last_heading_deg = COALESCE($6, d.last_heading_deg),
    signal_lost_at = NULL
FROM prev
WHERE d.id = $1
RETURNING d.user_id, d.name, d.sim_status, d.last_heading_deg,
          prev.signal_lost_at IS NOT NULL,
          ST_LineLocatePoint(d.route, ST_SetSRID(ST_MakePoint($3, $2), 4326))
`

const previousFix = `
SELECT last_lat, last_lon, last_seen_at
FROM devices
WHERE id = $1
FOR UPDATE
`

// PreviousFix returns the device's last stored position, or nil if it has
// none yet. Inside a transaction, FOR UPDATE locks the device's row until
// the transaction ends, so two positions of the same device are processed
// one after the other. Returns pgx.ErrNoRows if the device doesn't exist.
func (q *Queries) PreviousFix(ctx context.Context, id uuid.UUID) (*geo.Fix, error) {
	var lat, lon *float64
	var at *time.Time
	if err := q.db.QueryRow(ctx, previousFix, id).Scan(&lat, &lon, &at); err != nil {
		return nil, err
	}
	if lat == nil || lon == nil || at == nil {
		return nil, nil
	}
	return &geo.Fix{Lat: *lat, Lon: *lon, At: *at}, nil
}

// DeviceOwner is what UpdateDevicePosition returns about the device.
type DeviceOwner struct {
	UserID    uuid.UUID
	Name      string
	SimStatus string
	// HeadingDeg is the heading now stored (the new one, or the previous
	// one when the machine did not move far enough to tell).
	HeadingDeg *float64
	// SignalWasLost is true when the machine had a no-signal alert open;
	// this position ends it.
	SignalWasLost bool
	// RouteProgress is how far along its route the new position is (0 to
	// 1), nil without a route.
	RouteProgress *float64
}

// PositionUpdate is one new position with the motion worked out from the
// previous one (see internal/geo).
type PositionUpdate struct {
	Lat, Lon   float64
	At         time.Time
	SpeedKmh   *float64
	HeadingDeg *float64
}

// UpdateDevicePosition records a device's latest known position and motion
// and returns its owner and name, so the caller can push the update (and
// any alarms) to that user's browsers. It is called by internal/telemetry
// for every MQTT telemetry message, not by an HTTP handler - there is no
// "owning user" check because a device's telemetry doesn't come with a
// user's token. Returns pgx.ErrNoRows if the device doesn't exist.
func (q *Queries) UpdateDevicePosition(ctx context.Context, id uuid.UUID, p PositionUpdate) (DeviceOwner, error) {
	var o DeviceOwner
	err := q.db.QueryRow(ctx, updateDevicePosition, id, p.Lat, p.Lon, p.At, p.SpeedKmh, p.HeadingDeg).
		Scan(&o.UserID, &o.Name, &o.SimStatus, &o.HeadingDeg, &o.SignalWasLost, &o.RouteProgress)
	return o, err
}

const updateDeviceDetails = `
UPDATE devices
SET name = $3, kind = $4, working_width_m = $5, sim_speed_kmh = $6
WHERE id = $1 AND user_id = $2
RETURNING ` + deviceColumns

// DeviceDetails is what the user can edit about a machine.
type DeviceDetails struct {
	Name          string
	Kind          string
	WorkingWidthM float64
	SimSpeedKmh   float64
}

// UpdateDeviceDetails changes what the user can edit about a machine.
func (q *Queries) UpdateDeviceDetails(ctx context.Context, id, userID uuid.UUID, d DeviceDetails) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, updateDeviceDetails, id, userID, d.Name, d.Kind, d.WorkingWidthM, d.SimSpeedKmh))
}

const markSignalLost = `
UPDATE devices
SET signal_lost_at = $1::timestamptz
WHERE sim_status = 'running'
  AND signal_lost_at IS NULL
  AND last_seen_at IS NOT NULL
  AND last_seen_at < $1::timestamptz - make_interval(secs => $2)
RETURNING ` + deviceColumns

// MarkSignalLost finds running machines that have not reported for longer
// than timeout, marks them so they are only reported once, and returns
// them. Not scoped to a user: it runs for the whole backend (see
// internal/alarms.WatchSignal).
func (q *Queries) MarkSignalLost(ctx context.Context, now time.Time, timeout time.Duration) ([]Device, error) {
	return q.queryDevices(ctx, markSignalLost, now, timeout.Seconds())
}
