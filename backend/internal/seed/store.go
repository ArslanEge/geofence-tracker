package seed

import (
	"context"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/devices/db"
)

// The few writes below have no query in the regular packages because the
// app itself never needs them: they back-date things that normally happen
// "now" (an activity entry, a lost signal, a creation date).

const insertActivityAtSQL = `
INSERT INTO activity_log (user_id, action, subject_type, subject_id, subject_name, detail, occurred_at)
VALUES ($1, $2, $3, $4, $5, $6, $7)`

func insertActivityAt(ctx context.Context, conn db.DBTX, userID uuid.UUID, a entry) error {
	_, err := conn.Exec(ctx, insertActivityAtSQL, userID, a.action, a.subjectType, a.subjectID, a.subjectName, a.detail, a.at)
	return err
}

const lastFixBeforeSQL = `
SELECT lat, lon, recorded_at
FROM positions
WHERE device_id = $1 AND recorded_at < $2
ORDER BY recorded_at DESC
LIMIT 1`

// lastFix is the last position a device reported before some moment.
type lastFix struct {
	Lat, Lon float64
	At       time.Time
}

func lastFixBefore(ctx context.Context, conn db.DBTX, deviceID uuid.UUID, t time.Time) (lastFix, error) {
	var f lastFix
	err := conn.QueryRow(ctx, lastFixBeforeSQL, deviceID, t).Scan(&f.Lat, &f.Lon, &f.At)
	return f, err
}

// The farm was set up yesterday morning, so its machines and fields say so.
const (
	backdateDeviceSQL   = `UPDATE devices SET created_at = $2 WHERE id = $1`
	backdateGeofenceSQL = `UPDATE geofences SET created_at = $2 WHERE id = $1`
)

func backdateDevice(ctx context.Context, conn db.DBTX, id uuid.UUID, at time.Time) error {
	_, err := conn.Exec(ctx, backdateDeviceSQL, id, at)
	return err
}

func backdateGeofence(ctx context.Context, conn db.DBTX, id uuid.UUID, at time.Time) error {
	_, err := conn.Exec(ctx, backdateGeofenceSQL, id, at)
	return err
}
