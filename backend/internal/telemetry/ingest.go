package telemetry

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/alarms"
	alarmsdb "geofence-tracker/backend/internal/alarms/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	historydb "geofence-tracker/backend/internal/history/db"
)

// ingested is everything one telemetry message produced.
type ingested struct {
	owner  devicesdb.DeviceOwner
	alarms []alarmsdb.Alarm
}

// ingest stores one position, all in a single transaction:
//
//  1. update the device's latest position (this also locks the device's
//     row until commit, so positions of the same device are processed one
//     at a time even though each message has its own goroutine)
//  2. append the position to the device's history
//  3. check the geofences and record any enter/exit alarms
//
// Either all three happen or none do.
func ingest(ctx context.Context, pool *pgxpool.Pool, deviceID uuid.UUID, p payload) (ingested, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return ingested{}, err
	}
	// Rolls back if anything below fails; does nothing after a successful Commit.
	defer tx.Rollback(ctx)

	owner, err := devicesdb.New(tx).UpdateDevicePosition(ctx, deviceID, p.Lat, p.Lon, p.Timestamp)
	if err != nil {
		return ingested{}, err
	}

	if err := historydb.New(tx).InsertPosition(ctx, deviceID, p.Lat, p.Lon, p.Timestamp); err != nil {
		return ingested{}, err
	}

	newAlarms, err := alarms.Evaluate(ctx, alarmsdb.New(tx), alarms.Position{
		UserID:     owner.UserID,
		DeviceID:   deviceID,
		DeviceName: owner.Name,
		Lat:        p.Lat,
		Lon:        p.Lon,
		At:         p.Timestamp,
	})
	if err != nil {
		return ingested{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return ingested{}, err
	}
	return ingested{owner: owner, alarms: newAlarms}, nil
}
