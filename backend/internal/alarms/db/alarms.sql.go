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
SELECT id, name, speed_limit_kmh, max_stay_minutes
FROM geofences
WHERE user_id = $1
  AND ST_Contains(area, ST_SetSRID(ST_MakePoint($2, $3), 4326))
`

// GeofencesContainingPoint returns the user's geofences that contain the
// point, with their rules. The GIST index on geofences.area keeps this fast.
func (q *Queries) GeofencesContainingPoint(ctx context.Context, userID uuid.UUID, lat, lon float64) ([]GeofenceRef, error) {
	rows, err := q.db.Query(ctx, geofencesContainingPoint, userID, lon, lat)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	refs := []GeofenceRef{}
	for rows.Next() {
		var r GeofenceRef
		if err := rows.Scan(&r.ID, &r.Name, &r.SpeedLimitKmh, &r.MaxStayMinutes); err != nil {
			return nil, err
		}
		refs = append(refs, r)
	}
	return refs, rows.Err()
}

const listOpenVisits = `
SELECT v.id, g.id, g.name, g.speed_limit_kmh, g.max_stay_minutes,
       v.entered_at, v.speed_alerted, v.max_stay_alerted
FROM geofence_visits v
JOIN geofences g ON g.id = v.geofence_id
WHERE v.device_id = $1 AND v.exited_at IS NULL
`

// ListOpenVisits returns the fields the device is inside right now.
func (q *Queries) ListOpenVisits(ctx context.Context, deviceID uuid.UUID) ([]OpenVisit, error) {
	rows, err := q.db.Query(ctx, listOpenVisits, deviceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	visits := []OpenVisit{}
	for rows.Next() {
		var v OpenVisit
		if err := rows.Scan(&v.VisitID, &v.Geofence.ID, &v.Geofence.Name, &v.Geofence.SpeedLimitKmh,
			&v.Geofence.MaxStayMinutes, &v.EnteredAt, &v.SpeedAlerted, &v.MaxStayAlerted); err != nil {
			return nil, err
		}
		visits = append(visits, v)
	}
	return visits, rows.Err()
}

const startVisit = `
INSERT INTO geofence_visits (device_id, geofence_id, entered_at)
VALUES ($1, $2, $3)
RETURNING id
`

func (q *Queries) StartVisit(ctx context.Context, deviceID, geofenceID uuid.UUID, at time.Time) (int64, error) {
	var id int64
	err := q.db.QueryRow(ctx, startVisit, deviceID, geofenceID, at).Scan(&id)
	return id, err
}

const endVisit = `
UPDATE geofence_visits
SET exited_at = GREATEST($2, entered_at)
WHERE id = $1
`

// EndVisit closes a visit. GREATEST keeps exited_at from being before
// entered_at if positions arrive out of order.
func (q *Queries) EndVisit(ctx context.Context, visitID int64, at time.Time) error {
	_, err := q.db.Exec(ctx, endVisit, visitID, at)
	return err
}

const markVisitSpeedAlerted = `UPDATE geofence_visits SET speed_alerted = true WHERE id = $1`

func (q *Queries) MarkVisitSpeedAlerted(ctx context.Context, visitID int64) error {
	_, err := q.db.Exec(ctx, markVisitSpeedAlerted, visitID)
	return err
}

const markVisitMaxStayAlerted = `UPDATE geofence_visits SET max_stay_alerted = true WHERE id = $1`

func (q *Queries) MarkVisitMaxStayAlerted(ctx context.Context, visitID int64) error {
	_, err := q.db.Exec(ctx, markVisitMaxStayAlerted, visitID)
	return err
}

const createAlarm = `
INSERT INTO alarms (user_id, device_id, geofence_id, kind, value, lat, lon, occurred_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id, user_id, device_id, geofence_id, kind, value, lat, lon, occurred_at, reviewed_at
`

type CreateAlarmParams struct {
	UserID     uuid.UUID
	DeviceID   uuid.UUID
	GeofenceID *uuid.UUID
	Kind       string
	Value      *float64
	Lat        float64
	Lon        float64
	OccurredAt time.Time
}

// CreateAlarm stores an alarm. The returned Alarm has no device/geofence
// names; the caller fills them in.
func (q *Queries) CreateAlarm(ctx context.Context, p CreateAlarmParams) (Alarm, error) {
	row := q.db.QueryRow(ctx, createAlarm,
		p.UserID, p.DeviceID, p.GeofenceID, p.Kind, p.Value, p.Lat, p.Lon, p.OccurredAt)

	var a Alarm
	err := row.Scan(&a.ID, &a.UserID, &a.DeviceID, &a.GeofenceID, &a.Kind, &a.Value,
		&a.Lat, &a.Lon, &a.OccurredAt, &a.ReviewedAt)
	return a, err
}

const alarmColumns = `a.id, a.user_id, a.device_id, d.name AS device_name,
       a.geofence_id, g.name AS geofence_name,
       a.kind, a.value, a.lat, a.lon, a.occurred_at, a.reviewed_at`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanAlarm(row rowScanner) (Alarm, error) {
	var a Alarm
	err := row.Scan(&a.ID, &a.UserID, &a.DeviceID, &a.DeviceName, &a.GeofenceID, &a.GeofenceName,
		&a.Kind, &a.Value, &a.Lat, &a.Lon, &a.OccurredAt, &a.ReviewedAt)
	return a, err
}

const listAlarms = `
SELECT ` + alarmColumns + `
FROM alarms a
JOIN devices d ON d.id = a.device_id
LEFT JOIN geofences g ON g.id = a.geofence_id
WHERE a.user_id = $1
  AND ($2::text IS NULL OR a.kind = $2)
  AND ($3::boolean IS NULL OR (a.reviewed_at IS NOT NULL) = $3)
  AND ($4::uuid IS NULL OR a.device_id = $4)
  AND ($5::uuid IS NULL OR a.geofence_id = $5)
ORDER BY a.occurred_at DESC
LIMIT $6
`

// ListAlarmsParams filters the alarm list. A nil field means "any".
type ListAlarmsParams struct {
	UserID     uuid.UUID
	Kind       *string
	Reviewed   *bool
	DeviceID   *uuid.UUID
	GeofenceID *uuid.UUID
	Limit      int
}

func (q *Queries) ListAlarms(ctx context.Context, p ListAlarmsParams) ([]Alarm, error) {
	rows, err := q.db.Query(ctx, listAlarms, p.UserID, p.Kind, p.Reviewed, p.DeviceID, p.GeofenceID, p.Limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	alarms := []Alarm{}
	for rows.Next() {
		a, err := scanAlarm(rows)
		if err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}
	return alarms, rows.Err()
}

const reviewAlarm = `
WITH reviewed AS (
    UPDATE alarms
    SET reviewed_at = COALESCE(reviewed_at, $3)
    WHERE id = $1 AND user_id = $2
    RETURNING *
)
SELECT r.id, r.user_id, r.device_id, d.name AS device_name,
       r.geofence_id, g.name AS geofence_name,
       r.kind, r.value, r.lat, r.lon, r.occurred_at, r.reviewed_at
FROM reviewed r
JOIN devices d ON d.id = r.device_id
LEFT JOIN geofences g ON g.id = r.geofence_id
`

// ReviewAlarm marks one alarm as reviewed. Reviewing it again keeps the
// first time. Returns pgx.ErrNoRows if the user has no such alarm.
func (q *Queries) ReviewAlarm(ctx context.Context, id, userID uuid.UUID, at time.Time) (Alarm, error) {
	return scanAlarm(q.db.QueryRow(ctx, reviewAlarm, id, userID, at))
}

const reviewAllAlarms = `
UPDATE alarms
SET reviewed_at = $2
WHERE user_id = $1 AND reviewed_at IS NULL
RETURNING id
`

// ReviewAllAlarms marks every unreviewed alarm of the user as reviewed and
// returns their IDs.
func (q *Queries) ReviewAllAlarms(ctx context.Context, userID uuid.UUID, at time.Time) ([]uuid.UUID, error) {
	rows, err := q.db.Query(ctx, reviewAllAlarms, userID, at)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	ids := []uuid.UUID{}
	for rows.Next() {
		var id uuid.UUID
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

const countUnreviewedAlarms = `SELECT count(*) FROM alarms WHERE user_id = $1 AND reviewed_at IS NULL`

func (q *Queries) CountUnreviewedAlarms(ctx context.Context, userID uuid.UUID) (int64, error) {
	var n int64
	err := q.db.QueryRow(ctx, countUnreviewedAlarms, userID).Scan(&n)
	return n, err
}
