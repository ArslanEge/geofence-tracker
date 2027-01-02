package alarms

import (
	"context"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/alarms/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/realtime"
)

// Notifier pushes an event to one user's browsers. *realtime.Hub
// implements it.
type Notifier interface {
	Send(userID uuid.UUID, ev realtime.Event)
}

// SignalCheckInterval is how often WatchSignal looks for silent machines.
const SignalCheckInterval = 10 * time.Second

// WatchSignal raises a "no_signal" alert for every running machine that
// has not reported for longer than devicesdb.SignalTimeout, and ends the
// field visits of every machine that has gone quiet (running, paused or
// stopped), so time without reports is not counted as time in a field. A missing
// message can't trigger anything by itself, so this has to poll. Each
// outage is reported once: the machine is marked until its next position
// or its next start/pause/stop. It returns when ctx is cancelled.
func WatchSignal(ctx context.Context, pool *pgxpool.Pool, notifier Notifier) {
	ticker := time.NewTicker(SignalCheckInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case now := <-ticker.C:
			if err := checkSignal(ctx, pool, notifier, now); err != nil {
				log.Printf("alarms: no-signal check failed: %v", err)
			}
			if _, err := db.New(pool).EndSilentVisits(ctx, now.Add(-MaxSilence)); err != nil {
				log.Printf("alarms: could not end the visits of silent machines: %v", err)
			}
		}
	}
}

func checkSignal(ctx context.Context, pool *pgxpool.Pool, notifier Notifier, now time.Time) error {
	tx, err := pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	silent, err := devicesdb.New(tx).MarkSignalLost(ctx, now, devicesdb.SignalTimeout)
	if err != nil {
		return err
	}

	type outage struct {
		device devicesdb.Device
		alarm  db.Alarm
	}
	q := db.New(tx)
	raised := make([]outage, 0, len(silent))
	for _, d := range silent {
		if d.LastLat == nil || d.LastLon == nil || d.LastSeenAt == nil {
			continue
		}
		silentFor := now.Sub(*d.LastSeenAt).Seconds()
		a, err := q.CreateAlarm(ctx, db.CreateAlarmParams{
			UserID:     d.UserID,
			DeviceID:   d.ID,
			Kind:       db.KindNoSignal,
			Value:      &silentFor,
			Lat:        *d.LastLat,
			Lon:        *d.LastLon,
			OccurredAt: now,
		})
		if err != nil {
			return err
		}
		a.DeviceName = d.Name
		raised = append(raised, outage{device: d, alarm: a})
	}

	if err := tx.Commit(ctx); err != nil {
		return err
	}

	// Only after the commit, like telemetry does.
	for _, o := range raised {
		log.Printf("alarm: %s has no signal", o.device.Name)
		notifier.Send(o.device.UserID, realtime.Event{Type: realtime.EventDeviceUpdated, Data: o.device})
		notifier.Send(o.device.UserID, realtime.Event{Type: realtime.EventAlarm, Data: o.alarm})
	}
	return nil
}
