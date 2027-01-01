// Code generated to match sqlc's output for queries/history.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"time"

	"github.com/google/uuid"
)

const insertPosition = `
INSERT INTO positions (device_id, lat, lon, recorded_at, speed_kmh)
VALUES ($1, $2, $3, $4, $5)
`

func (q *Queries) InsertPosition(ctx context.Context, deviceID uuid.UUID, lat, lon float64, at time.Time, speedKmh *float64) error {
	_, err := q.db.Exec(ctx, insertPosition, deviceID, lat, lon, at, speedKmh)
	return err
}

const deviceBelongsToUser = `
SELECT EXISTS (SELECT 1 FROM devices WHERE id = $1 AND user_id = $2)
`

func (q *Queries) DeviceBelongsToUser(ctx context.Context, deviceID, userID uuid.UUID) (bool, error) {
	var ok bool
	err := q.db.QueryRow(ctx, deviceBelongsToUser, deviceID, userID).Scan(&ok)
	return ok, err
}

const listPositions = `
SELECT lat, lon, recorded_at, speed_kmh
FROM (
    SELECT lat, lon, recorded_at, speed_kmh,
           row_number() OVER (ORDER BY recorded_at) AS rn,
           count(*) OVER () AS total
    FROM positions
    WHERE device_id = $1 AND recorded_at BETWEEN $2 AND $3
) t
WHERE (rn - 1) % GREATEST(1, CEIL(total::float8 / $4)::bigint) = 0
ORDER BY recorded_at
`

// ListPositions returns the device's track between from and to, oldest
// first. If there are more than maxPoints positions, every n-th one is
// returned so the whole time range is still covered with about maxPoints
// points - plenty to draw a line on a map.
func (q *Queries) ListPositions(ctx context.Context, deviceID uuid.UUID, from, to time.Time, maxPoints int) ([]Point, error) {
	rows, err := q.db.Query(ctx, listPositions, deviceID, from, to, maxPoints)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	points := []Point{}
	for rows.Next() {
		var p Point
		if err := rows.Scan(&p.Lat, &p.Lon, &p.RecordedAt, &p.SpeedKmh); err != nil {
			return nil, err
		}
		points = append(points, p)
	}
	return points, rows.Err()
}
