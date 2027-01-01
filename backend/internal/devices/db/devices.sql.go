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
)

// deviceColumns is the column list every query below returns, in the order
// scanDevice expects. The route comes back as GeoJSON text (or NULL).
const deviceColumns = `id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at`

// rowScanner is satisfied by both pgx.Row (single row) and pgx.Rows (one
// row of a result set), so scanDevice works for both.
type rowScanner interface {
	Scan(dest ...any) error
}

func scanDevice(row rowScanner) (Device, error) {
	var d Device
	var route *string
	err := row.Scan(&d.ID, &d.UserID, &d.Name, &route, &d.SimStatus,
		&d.LastLat, &d.LastLon, &d.LastSeenAt, &d.CreatedAt)
	if err != nil {
		return d, err
	}
	if route != nil {
		d.Route = json.RawMessage(*route)
	}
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
SET sim_status = $3
WHERE id = $1 AND user_id = $2
RETURNING ` + deviceColumns

func (q *Queries) SetDeviceSimStatus(ctx context.Context, id, userID uuid.UUID, status string) (Device, error) {
	return scanDevice(q.db.QueryRow(ctx, setDeviceSimStatus, id, userID, status))
}

const updateDevicePosition = `
UPDATE devices
SET last_lat = $2, last_lon = $3, last_seen_at = $4
WHERE id = $1
RETURNING user_id, name
`

// DeviceOwner is what UpdateDevicePosition returns about the device.
type DeviceOwner struct {
	UserID uuid.UUID
	Name   string
}

// UpdateDevicePosition records a device's latest known position and returns
// its owner and name, so the caller can push the update (and any alarms) to
// that user's browsers. It is called by internal/telemetry for every MQTT
// telemetry message, not by an HTTP handler - there is no "owning user"
// check because a device's telemetry doesn't come with a user's token.
// Returns pgx.ErrNoRows if the device doesn't exist.
//
// Inside a transaction, the UPDATE also locks the device's row until the
// transaction ends, so two positions of the same device are processed one
// after the other.
func (q *Queries) UpdateDevicePosition(ctx context.Context, id uuid.UUID, lat, lon float64, seenAt time.Time) (DeviceOwner, error) {
	var o DeviceOwner
	err := q.db.QueryRow(ctx, updateDevicePosition, id, lat, lon, seenAt).Scan(&o.UserID, &o.Name)
	return o, err
}
