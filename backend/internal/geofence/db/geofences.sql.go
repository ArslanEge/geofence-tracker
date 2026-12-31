// Code generated to match sqlc's output for queries/geofences.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"encoding/json"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Queries struct {
	pool *pgxpool.Pool
}

func New(pool *pgxpool.Pool) *Queries {
	return &Queries{pool: pool}
}

const createGeofence = `
INSERT INTO geofences (user_id, name, area)
VALUES ($1, $2, ST_SetSRID(ST_GeomFromGeoJSON($3), 4326))
RETURNING id, user_id, name, ST_AsGeoJSON(area) AS area, created_at
`

// CreateGeofence takes the polygon as a GeoJSON string (what Terra Draw
// produces on the frontend) and stores it as a PostGIS geometry.
func (q *Queries) CreateGeofence(ctx context.Context, userID uuid.UUID, name, areaGeoJSON string) (Geofence, error) {
	row := q.pool.QueryRow(ctx, createGeofence, userID, name, areaGeoJSON)

	var g Geofence
	var areaText string
	if err := row.Scan(&g.ID, &g.UserID, &g.Name, &areaText, &g.CreatedAt); err != nil {
		return g, err
	}
	g.Area = json.RawMessage(areaText)
	return g, nil
}

const listGeofencesByUser = `
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at
FROM geofences
WHERE user_id = $1
ORDER BY created_at DESC
`

func (q *Queries) ListGeofencesByUser(ctx context.Context, userID uuid.UUID) ([]Geofence, error) {
	rows, err := q.pool.Query(ctx, listGeofencesByUser, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var geofences []Geofence
	for rows.Next() {
		var g Geofence
		var areaText string
		if err := rows.Scan(&g.ID, &g.UserID, &g.Name, &areaText, &g.CreatedAt); err != nil {
			return nil, err
		}
		g.Area = json.RawMessage(areaText)
		geofences = append(geofences, g)
	}
	return geofences, rows.Err()
}

const getGeofence = `
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at
FROM geofences
WHERE id = $1 AND user_id = $2
`

func (q *Queries) GetGeofence(ctx context.Context, id, userID uuid.UUID) (Geofence, error) {
	row := q.pool.QueryRow(ctx, getGeofence, id, userID)

	var g Geofence
	var areaText string
	if err := row.Scan(&g.ID, &g.UserID, &g.Name, &areaText, &g.CreatedAt); err != nil {
		return g, err
	}
	g.Area = json.RawMessage(areaText)
	return g, nil
}

const deleteGeofence = `
DELETE FROM geofences
WHERE id = $1 AND user_id = $2
`

func (q *Queries) DeleteGeofence(ctx context.Context, id, userID uuid.UUID) error {
	tag, err := q.pool.Exec(ctx, deleteGeofence, id, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}
