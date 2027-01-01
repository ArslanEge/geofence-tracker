// Code generated to match sqlc's output for queries/alarms.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"time"

	"github.com/google/uuid"
)

const geofencesContainingPoint = `
SELECT id, name
FROM geofences
WHERE user_id = $1
  AND ST_Contains(area, ST_SetSRID(ST_MakePoint($2, $3), 4326))
`

// GeofencesContainingPoint returns the user's geofences that contain the
// point. The GIST index on geofences.area keeps this fast.
func (q *Queries) GeofencesContainingPoint(ctx context.Context, userID uuid.UUID, lat, lon float64) ([]GeofenceRef, error) {
	return q.queryRefs(ctx, geofencesContainingPoint, userID, lon, lat)
}

const listDeviceGeofenceState = `
SELECT g.id, g.name
FROM device_geofence_state s
JOIN geofences g ON g.id = s.geofence_id
WHERE s.device_id = $1
`

// ListDeviceGeofenceState returns the geofences the device was inside
// after its previous position.
func (q *Queries) ListDeviceGeofenceState(ctx context.Context, deviceID uuid.UUID) ([]GeofenceRef, error) {
	return q.queryRefs(ctx, listDeviceGeofenceState, deviceID)
}

func (q *Queries) queryRefs(ctx context.Context, query string, args ...any) ([]GeofenceRef, error) {
	rows, err := q.db.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	refs := []GeofenceRef{}
	for rows.Next() {
		var r GeofenceRef
		if err := rows.Scan(&r.ID, &r.Name); err != nil {
			return nil, err
		}
		refs = append(refs, r)
	}
	return refs, rows.Err()
}

const enterGeofence = `
INSERT INTO device_geofence_state (device_id, geofence_id, entered_at)
VALUES ($1, $2, $3)
ON CONFLICT DO NOTHING
`

func (q *Queries) EnterGeofence(ctx context.Context, deviceID, geofenceID uuid.UUID, at time.Time) error {
	_, err := q.db.Exec(ctx, enterGeofence, deviceID, geofenceID, at)
	return err
}

const exitGeofence = `
DELETE FROM device_geofence_state
WHERE device_id = $1 AND geofence_id = $2
`

func (q *Queries) ExitGeofence(ctx context.Context, deviceID, geofenceID uuid.UUID) error {
	_, err := q.db.Exec(ctx, exitGeofence, deviceID, geofenceID)
	return err
}

const createAlarm = `
INSERT INTO alarms (user_id, device_id, geofence_id, kind, lat, lon, occurred_at)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING id, user_id, device_id, geofence_id, kind, lat, lon, occurred_at
`

type CreateAlarmParams struct {
	UserID     uuid.UUID
	DeviceID   uuid.UUID
	GeofenceID uuid.UUID
	Kind       string
	Lat        float64
	Lon        float64
	OccurredAt time.Time
}

// CreateAlarm stores an alarm. The returned Alarm has no device/geofence
// names; the caller fills them in.
func (q *Queries) CreateAlarm(ctx context.Context, p CreateAlarmParams) (Alarm, error) {
	row := q.db.QueryRow(ctx, createAlarm,
		p.UserID, p.DeviceID, p.GeofenceID, p.Kind, p.Lat, p.Lon, p.OccurredAt)

	var a Alarm
	err := row.Scan(&a.ID, &a.UserID, &a.DeviceID, &a.GeofenceID, &a.Kind, &a.Lat, &a.Lon, &a.OccurredAt)
	return a, err
}

const listAlarmsByUser = `
SELECT a.id, a.user_id, a.device_id, d.name AS device_name,
       a.geofence_id, g.name AS geofence_name,
       a.kind, a.lat, a.lon, a.occurred_at
FROM alarms a
JOIN devices d ON d.id = a.device_id
JOIN geofences g ON g.id = a.geofence_id
WHERE a.user_id = $1
ORDER BY a.occurred_at DESC
LIMIT $2
`

func (q *Queries) ListAlarmsByUser(ctx context.Context, userID uuid.UUID, limit int) ([]Alarm, error) {
	rows, err := q.db.Query(ctx, listAlarmsByUser, userID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	alarms := []Alarm{}
	for rows.Next() {
		var a Alarm
		if err := rows.Scan(&a.ID, &a.UserID, &a.DeviceID, &a.DeviceName,
			&a.GeofenceID, &a.GeofenceName, &a.Kind, &a.Lat, &a.Lon, &a.OccurredAt); err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}
	return alarms, rows.Err()
}
