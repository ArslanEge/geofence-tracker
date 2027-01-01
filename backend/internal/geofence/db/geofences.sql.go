// Code generated to match sqlc's output for queries/geofences.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"encoding/json"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

// geofenceColumns is the column list every query below returns, in the
// order scanGeofence expects.
const geofenceColumns = `id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
       speed_limit_kmh, max_stay_minutes,
       ST_Area(area::geography) / 10000 AS area_ha,
       (SELECT count(*) FROM geofence_visits v
         WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanGeofence(row rowScanner) (Geofence, error) {
	var g Geofence
	var areaText string
	err := row.Scan(&g.ID, &g.UserID, &g.Name, &areaText, &g.CreatedAt,
		&g.SpeedLimitKmh, &g.MaxStayMinutes, &g.AreaHa, &g.MachinesInside)
	if err != nil {
		return g, err
	}
	g.Area = json.RawMessage(areaText)
	return g, nil
}

const createGeofence = `
INSERT INTO geofences (user_id, name, area)
VALUES ($1, $2, ST_SetSRID(ST_GeomFromGeoJSON($3), 4326))
RETURNING ` + geofenceColumns

// CreateGeofence takes the polygon as a GeoJSON string (what Terra Draw
// produces on the frontend) and stores it as a PostGIS geometry.
func (q *Queries) CreateGeofence(ctx context.Context, userID uuid.UUID, name, areaGeoJSON string) (Geofence, error) {
	return scanGeofence(q.db.QueryRow(ctx, createGeofence, userID, name, areaGeoJSON))
}

const listGeofencesByUser = `
SELECT ` + geofenceColumns + `
FROM geofences
WHERE user_id = $1
ORDER BY created_at DESC
`

func (q *Queries) ListGeofencesByUser(ctx context.Context, userID uuid.UUID) ([]Geofence, error) {
	rows, err := q.db.Query(ctx, listGeofencesByUser, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	// Start from an empty slice, not nil, so an empty list is sent as []
	// in JSON instead of null.
	geofences := []Geofence{}
	for rows.Next() {
		g, err := scanGeofence(rows)
		if err != nil {
			return nil, err
		}
		geofences = append(geofences, g)
	}
	return geofences, rows.Err()
}

const getGeofence = `
SELECT ` + geofenceColumns + `
FROM geofences
WHERE id = $1 AND user_id = $2
`

func (q *Queries) GetGeofence(ctx context.Context, id, userID uuid.UUID) (Geofence, error) {
	return scanGeofence(q.db.QueryRow(ctx, getGeofence, id, userID))
}

const setGeofenceRules = `
UPDATE geofences
SET speed_limit_kmh = $3, max_stay_minutes = $4
WHERE id = $1 AND user_id = $2
RETURNING ` + geofenceColumns

// SetGeofenceRules replaces the field's rules; nil turns a rule off.
func (q *Queries) SetGeofenceRules(ctx context.Context, id, userID uuid.UUID, speedLimitKmh *float64, maxStayMinutes *int32) (Geofence, error) {
	return scanGeofence(q.db.QueryRow(ctx, setGeofenceRules, id, userID, speedLimitKmh, maxStayMinutes))
}

const deleteGeofence = `
DELETE FROM geofences
WHERE id = $1 AND user_id = $2
`

func (q *Queries) DeleteGeofence(ctx context.Context, id, userID uuid.UUID) error {
	tag, err := q.db.Exec(ctx, deleteGeofence, id, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}
