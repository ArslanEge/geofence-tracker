package telemetry

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/alarms"
	alarmsdb "geofence-tracker/backend/internal/alarms/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/geo"
	historydb "geofence-tracker/backend/internal/history/db"
)

// ingested is everything one telemetry message produced.
type ingested struct {
	owner  devicesdb.DeviceOwner
	motion geo.Motion
	alarms []alarmsdb.Alarm
}

// ingest stores one position, all in a single transaction:
//
//  1. read the device's previous position (this also locks the device's
//     row until commit, so positions of the same device are processed one
//     at a time even though each message has its own goroutine) and work
//     out the speed and heading since then
//  2. update the device's latest position and motion
//  3. append the position to the device's history
//  4. check the fields and their rules and record any alarms
//
// Either all of it happens or none of it does.
func ingest(ctx context.Context, pool *pgxpool.Pool, deviceID uuid.UUID, p payload) (ingested, error) {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return ingested{}, err
	}
	// Rolls back if anything below fails; does nothing after a successful Commit.
	defer tx.Rollback(ctx)

	devices := devicesdb.New(tx)
	prev, err := devices.PreviousFix(ctx, deviceID)
	if err != nil {
		return ingested{}, err
	}
	motion := geo.MotionBetween(prev, geo.Fix{Lat: p.Lat, Lon: p.Lon, At: p.Timestamp})

	owner, err := devices.UpdateDevicePosition(ctx, deviceID, devicesdb.PositionUpdate{
		Lat:        p.Lat,
		Lon:        p.Lon,
		At:         p.Timestamp,
		SpeedKmh:   motion.SpeedKmh,
		HeadingDeg: motion.HeadingDeg,
	})
	if err != nil {
		return ingested{}, err
	}

	if err := historydb.New(tx).InsertPosition(ctx, deviceID, p.Lat, p.Lon, p.Timestamp, motion.SpeedKmh); err != nil {
		return ingested{}, err
	}

	newAlarms, err := alarms.Evaluate(ctx, alarmsdb.New(tx), alarms.Position{
		UserID:     owner.UserID,
		DeviceID:   deviceID,
		DeviceName: owner.Name,
		Lat:        p.Lat,
		Lon:        p.Lon,
		At:         p.Timestamp,
		SpeedKmh:   motion.SpeedKmh,
		PrevAt:     prevAt(prev),
	})
	if err != nil {
		return ingested{}, err
	}

	if err := tx.Commit(ctx); err != nil {
		return ingested{}, err
	}
	return ingested{owner: owner, motion: motion, alarms: newAlarms}, nil
}

func prevAt(prev *geo.Fix) *time.Time {
	if prev == nil {
		return nil
	}
	return &prev.At
}

// Ingest stores one position exactly as if the device had sent it over
// MQTT: speed and heading, history, visits and alarms. It does not push
// anything to browsers. The demo seeder (internal/seed) uses it to build a
// realistic past from the same rules the live system runs.
func Ingest(ctx context.Context, pool *pgxpool.Pool, deviceID uuid.UUID, lat, lon float64, at time.Time) error {
	_, err := ingest(ctx, pool, deviceID, payload{Lat: lat, Lon: lon, Timestamp: at})
	return err
}
