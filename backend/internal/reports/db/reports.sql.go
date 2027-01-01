// Code generated to match sqlc's output for queries/reports.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"time"

	"github.com/google/uuid"
)

const machineStats = `
WITH steps AS (
    SELECT p.device_id, p.speed_kmh,
           p.recorded_at - lag(p.recorded_at) OVER w AS dt,
           ST_Distance(
               ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)::geography,
               ST_SetSRID(ST_MakePoint(lag(p.lon) OVER w, lag(p.lat) OVER w), 4326)::geography
           ) AS dist_m
    FROM positions p
    JOIN devices d ON d.id = p.device_id
    WHERE d.user_id = $1 AND p.recorded_at >= $2 AND p.recorded_at < $3
    WINDOW w AS (PARTITION BY p.device_id ORDER BY p.recorded_at)
),
driving AS (
    SELECT device_id,
           count(*) AS positions,
           COALESCE(sum(dist_m) FILTER (
               WHERE dt <= interval '2 minutes' AND COALESCE(speed_kmh, 0) <= 150), 0) AS distance_m,
           COALESCE(EXTRACT(EPOCH FROM sum(dt) FILTER (
               WHERE dt <= interval '2 minutes' AND dist_m >= 0.5 AND COALESCE(speed_kmh, 0) <= 150)), 0) AS moving_s,
           max(speed_kmh) FILTER (WHERE speed_kmh <= 150) AS max_speed_kmh
    FROM steps
    GROUP BY device_id
),
inside AS (
    SELECT v.device_id,
           EXTRACT(EPOCH FROM sum(LEAST(COALESCE(v.exited_at, $4), $3) - GREATEST(v.entered_at, $2))) AS inside_s,
           count(DISTINCT v.geofence_id) AS fields_visited
    FROM geofence_visits v
    JOIN devices d ON d.id = v.device_id
    WHERE d.user_id = $1 AND v.entered_at < $3 AND COALESCE(v.exited_at, $4) > $2
    GROUP BY v.device_id
),
alerts AS (
    SELECT device_id,
           count(*) AS total,
           count(*) FILTER (WHERE kind IN ('speed', 'max_stay', 'no_signal')) AS rule_breaks
    FROM alarms
    WHERE user_id = $1 AND occurred_at >= $2 AND occurred_at < $3
    GROUP BY device_id
)
SELECT d.id, d.name, d.kind,
       COALESCE(dr.positions, 0), COALESCE(dr.distance_m, 0), COALESCE(dr.moving_s, 0), dr.max_speed_kmh,
       COALESCE(i.inside_s, 0), COALESCE(i.fields_visited, 0),
       COALESCE(a.total, 0), COALESCE(a.rule_breaks, 0)
FROM devices d
LEFT JOIN driving dr ON dr.device_id = d.id
LEFT JOIN inside i ON i.device_id = d.id
LEFT JOIN alerts a ON a.device_id = d.id
WHERE d.user_id = $1
ORDER BY d.name
`

// MachineStats returns every machine of the user with its figures over
// [since, until). now ends visits that are still going on.
func (q *Queries) MachineStats(ctx context.Context, userID uuid.UUID, since, until, now time.Time) ([]MachineStats, error) {
	rows, err := q.db.Query(ctx, machineStats, userID, since, until, now)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []MachineStats{}
	for rows.Next() {
		var m MachineStats
		if err := rows.Scan(&m.DeviceID, &m.DeviceName, &m.Kind, &m.Positions, &m.DistanceM, &m.MovingSec,
			&m.MaxSpeedKmh, &m.InsideSec, &m.FieldsVisited, &m.Alerts, &m.RuleBreaks); err != nil {
			return nil, err
		}
		out = append(out, m)
	}
	return out, rows.Err()
}

const alertCounts = `
SELECT kind, floor(EXTRACT(EPOCH FROM occurred_at - $2) / 3600)::int AS hour, count(*)
FROM alarms
WHERE user_id = $1 AND occurred_at >= $2 AND occurred_at < $3
GROUP BY kind, hour
`

func (q *Queries) AlertCounts(ctx context.Context, userID uuid.UUID, since, until time.Time) ([]AlertCount, error) {
	rows, err := q.db.Query(ctx, alertCounts, userID, since, until)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []AlertCount{}
	for rows.Next() {
		var c AlertCount
		if err := rows.Scan(&c.Kind, &c.Hour, &c.Count); err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

const countAlerts = `SELECT count(*) FROM alarms WHERE user_id = $1 AND occurred_at >= $2 AND occurred_at < $3`

func (q *Queries) CountAlerts(ctx context.Context, userID uuid.UUID, since, until time.Time) (int64, error) {
	var n int64
	err := q.db.QueryRow(ctx, countAlerts, userID, since, until).Scan(&n)
	return n, err
}

const countUnreviewed = `SELECT count(*) FROM alarms WHERE user_id = $1 AND reviewed_at IS NULL`

func (q *Queries) CountUnreviewed(ctx context.Context, userID uuid.UUID) (int64, error) {
	var n int64
	err := q.db.QueryRow(ctx, countUnreviewed, userID).Scan(&n)
	return n, err
}

const machinesInFields = `
SELECT count(DISTINCT v.device_id)
FROM geofence_visits v
JOIN devices d ON d.id = v.device_id
WHERE d.user_id = $1 AND v.exited_at IS NULL
`

// MachinesInFields counts the user's machines that are inside at least
// one field right now.
func (q *Queries) MachinesInFields(ctx context.Context, userID uuid.UUID) (int64, error) {
	var n int64
	err := q.db.QueryRow(ctx, machinesInFields, userID).Scan(&n)
	return n, err
}
