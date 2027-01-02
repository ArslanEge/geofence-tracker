// Code generated to match sqlc's output for queries/fieldstats.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

const fieldCoverage = `
WITH pts AS (
    SELECT p.device_id, p.lat, p.lon, p.recorded_at,
           CASE WHEN p.recorded_at - lag(p.recorded_at) OVER w > interval '2 minutes'
                  OR COALESCE(p.speed_kmh, 0) > 150
                THEN 1 ELSE 0 END AS new_run
    FROM positions p
    JOIN devices d ON d.id = p.device_id
    WHERE d.user_id = $1 AND p.recorded_at >= $2 AND p.recorded_at < $3
    WINDOW w AS (PARTITION BY p.device_id ORDER BY p.recorded_at)
),
runs AS (
    SELECT device_id, lat, lon, recorded_at,
           sum(new_run) OVER (PARTITION BY device_id ORDER BY recorded_at) AS run
    FROM pts
),
tracks AS (
    SELECT device_id,
           ST_MakeLine(ST_SetSRID(ST_MakePoint(lon, lat), 4326) ORDER BY recorded_at) AS line
    FROM runs
    GROUP BY device_id, run
    HAVING count(*) >= 2
),
worked AS (
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(ST_Buffer(t.line::geography, d.working_width_m / 2)::geometry), 3), 1e-7) AS geom
    FROM tracks t
    JOIN devices d ON d.id = t.device_id
),
cut AS (
    SELECT f.id, f.area, f.created_at,
           ST_CollectionExtract(ST_Intersection(ST_CollectionExtract(ST_MakeValid(f.area), 3), w.geom, 1e-7), 3) AS geom
    FROM geofences f
    CROSS JOIN worked w
    WHERE f.user_id = $1 AND ($4::uuid IS NULL OR f.id = $4)
)
SELECT c.id,
       ST_Area(c.area::geography) / 10000 AS area_ha,
       COALESCE(ST_Area(c.geom::geography), 0) / 10000 AS worked_ha,
       CASE WHEN $5 THEN ST_AsGeoJSON(c.geom, 7) END AS worked_area
FROM cut c
ORDER BY c.created_at DESC
`

// FieldCoverageParams selects the time range and fields. GeofenceID nil
// means every field of the user. WithArea also returns the worked area
// itself, not just its size.
type FieldCoverageParams struct {
	UserID     uuid.UUID
	Since      time.Time
	Until      time.Time
	GeofenceID *uuid.UUID
	WithArea   bool
}

// FieldCoverage works out, for each field, how many hectares the machines
// covered in the time range (see queries/fieldstats.sql).
func (q *Queries) FieldCoverage(ctx context.Context, p FieldCoverageParams) ([]Coverage, error) {
	rows, err := q.db.Query(ctx, fieldCoverage, p.UserID, p.Since, p.Until, p.GeofenceID, p.WithArea)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := []Coverage{}
	for rows.Next() {
		var c Coverage
		var area *string
		if err := rows.Scan(&c.GeofenceID, &c.AreaHa, &c.WorkedHa, &area); err != nil {
			return nil, err
		}
		if area != nil && c.WorkedHa > 0 {
			c.WorkedArea = json.RawMessage(*area)
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

const machineCoverage = `
WITH machine AS (
    SELECT id, working_width_m FROM devices WHERE id = $2 AND user_id = $1
),
pts AS (
    SELECT p.lat, p.lon, p.recorded_at,
           CASE WHEN p.recorded_at - lag(p.recorded_at) OVER (ORDER BY p.recorded_at) > interval '2 minutes'
                  OR COALESCE(p.speed_kmh, 0) > 150
                THEN 1 ELSE 0 END AS new_run
    FROM positions p
    JOIN machine m ON m.id = p.device_id
    WHERE p.recorded_at >= $3 AND p.recorded_at < $4
),
runs AS (
    SELECT lat, lon, recorded_at, sum(new_run) OVER (ORDER BY recorded_at) AS run
    FROM pts
),
tracks AS (
    SELECT ST_MakeLine(ST_SetSRID(ST_MakePoint(lon, lat), 4326) ORDER BY recorded_at) AS line
    FROM runs
    GROUP BY run
    HAVING count(*) >= 2
),
worked AS (
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(ST_Buffer(t.line::geography, m.working_width_m / 2)::geometry), 3), 1e-7) AS geom
    FROM tracks t
    CROSS JOIN machine m
),
fields AS (
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(area), 3), 1e-7) AS geom FROM geofences WHERE user_id = $1
),
inside AS (
    SELECT ST_CollectionExtract(ST_Intersection(f.geom, w.geom, 1e-7), 3) AS geom
    FROM worked w
    CROSS JOIN fields f
)
SELECT COALESCE(ST_Area(i.geom::geography), 0) / 10000 AS worked_ha,
       ST_AsGeoJSON(i.geom, 7) AS worked_area
FROM machine m
CROSS JOIN inside i
`

// MachineCoverage works out the part of the user's fields one machine
// worked in the time range (see queries/fieldstats.sql). pgx.ErrNoRows
// means the machine is not the user's.
func (q *Queries) MachineCoverage(ctx context.Context, userID, deviceID uuid.UUID, since, until time.Time) (MachineCoverage, error) {
	var c MachineCoverage
	var area *string
	if err := q.db.QueryRow(ctx, machineCoverage, userID, deviceID, since, until).Scan(&c.WorkedHa, &area); err != nil {
		return c, err
	}
	if area != nil && c.WorkedHa > 0 {
		c.WorkedArea = json.RawMessage(*area)
	}
	return c, nil
}

const listVisits = `
SELECT v.device_id, d.name, v.geofence_id, g.name, v.entered_at, v.exited_at
FROM geofence_visits v
JOIN devices d ON d.id = v.device_id
JOIN geofences g ON g.id = v.geofence_id
WHERE d.user_id = $1
  AND v.entered_at < $3
  AND (v.exited_at IS NULL OR v.exited_at > $2)
  AND ($4::uuid IS NULL OR v.geofence_id = $4)
ORDER BY v.entered_at
`

// ListVisits returns the user's visits that overlap [since, until),
// optionally only those in one field.
func (q *Queries) ListVisits(ctx context.Context, userID uuid.UUID, since, until time.Time, geofenceID *uuid.UUID) ([]Visit, error) {
	rows, err := q.db.Query(ctx, listVisits, userID, since, until, geofenceID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	visits := []Visit{}
	for rows.Next() {
		var v Visit
		if err := rows.Scan(&v.DeviceID, &v.DeviceName, &v.GeofenceID, &v.GeofenceName, &v.EnteredAt, &v.ExitedAt); err != nil {
			return nil, err
		}
		visits = append(visits, v)
	}
	return visits, rows.Err()
}

const geofenceExists = `SELECT EXISTS (SELECT 1 FROM geofences WHERE id = $1 AND user_id = $2)`

func (q *Queries) GeofenceExists(ctx context.Context, id, userID uuid.UUID) (bool, error) {
	var ok bool
	err := q.db.QueryRow(ctx, geofenceExists, id, userID).Scan(&ok)
	return ok, err
}
