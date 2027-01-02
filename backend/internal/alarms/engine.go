// Package alarms raises alerts about a user's machines:
//
//   - "enter" / "exit" when a machine crosses one of the user's fields
//   - "speed" when it goes faster than a field's speed limit
//   - "max_stay" when it stays in a field longer than the field allows
//   - "no_signal" when a running machine stops reporting (see signal.go)
//
// Every user's fields apply to all of that user's machines. Each stay of a
// machine in a field is recorded as a visit (geofence_visits); the rules
// fire at most once per visit.
package alarms

import (
	"context"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/alarms/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
)

// Position is a device's newly reported position.
type Position struct {
	UserID     uuid.UUID
	DeviceID   uuid.UUID
	DeviceName string
	Lat        float64
	Lon        float64
	At         time.Time
	// SpeedKmh is nil when the speed could not be worked out.
	SpeedKmh *float64
	// PrevAt is when the device reported before this, nil for its first
	// report.
	PrevAt *time.Time
}

// MaxSilence is the longest gap between two reports that still counts as
// one stay in a field: the same limit after which a running machine has
// no signal.
const MaxSilence = devicesdb.SignalTimeout

// Evaluate compares p with the fields the device was inside before, opens
// and closes visits, checks the field rules and returns the new alarms
// (with names filled in).
//
// It must run in the same transaction that stored the position (see
// internal/telemetry): that transaction holds a lock on the device's row,
// so two positions of the same device are always evaluated one after the
// other and can't both raise the same alarm.
func Evaluate(ctx context.Context, q *db.Queries, p Position) ([]db.Alarm, error) {
	inside, err := q.GeofencesContainingPoint(ctx, p.UserID, p.Lat, p.Lon)
	if err != nil {
		return nil, err
	}
	open, err := q.ListOpenVisits(ctx, p.DeviceID)
	if err != nil {
		return nil, err
	}

	// After a silence (no signal, stopped, paused without reports) nothing
	// is known about where the machine was, so its visits ended at the last
	// report before the gap. Usually WatchSignal has already closed them;
	// this covers gaps it did not see, such as the seeded history. If the
	// machine is back inside a field, a new visit starts without an "enter"
	// alert: it did not cross the edge, it came back on air.
	resumed := afterSilence(p)
	if resumed {
		for _, v := range open {
			if err := q.EndVisit(ctx, v.VisitID, *p.PrevAt); err != nil {
				return nil, err
			}
		}
		open = nil
	}

	before := make([]db.GeofenceRef, len(open))
	for i, v := range open {
		before[i] = v.Geofence
	}
	entered, exited := diff(before, inside)
	alarms := []db.Alarm{}

	exitedIDs := make(map[uuid.UUID]bool, len(exited))
	for _, g := range exited {
		exitedIDs[g.ID] = true
	}
	// The visits that are still open after this position.
	current := []db.OpenVisit{}
	for _, v := range open {
		if !exitedIDs[v.Geofence.ID] {
			current = append(current, v)
			continue
		}
		if err := q.EndVisit(ctx, v.VisitID, p.At); err != nil {
			return nil, err
		}
		a, err := record(ctx, q, p, &v.Geofence, db.KindExit, nil)
		if err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}

	for _, g := range entered {
		visitID, err := q.StartVisit(ctx, p.DeviceID, g.ID, p.At)
		if err != nil {
			return nil, err
		}
		current = append(current, db.OpenVisit{VisitID: visitID, Geofence: g, EnteredAt: p.At})
		if resumed {
			continue
		}
		a, err := record(ctx, q, p, &g, db.KindEnter, nil)
		if err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}

	for _, v := range current {
		for _, b := range checkRules(v, p) {
			a, err := record(ctx, q, p, &v.Geofence, b.kind, &b.value)
			if err != nil {
				return nil, err
			}
			alarms = append(alarms, a)
			mark := q.MarkVisitSpeedAlerted
			if b.kind == db.KindMaxStay {
				mark = q.MarkVisitMaxStayAlerted
			}
			if err := mark(ctx, v.VisitID); err != nil {
				return nil, err
			}
		}
	}

	return alarms, nil
}

// afterSilence reports whether p is the first report after the device
// was quiet for longer than MaxSilence.
func afterSilence(p Position) bool {
	return p.PrevAt != nil && p.At.Sub(*p.PrevAt) > MaxSilence
}

// breach is a rule that was broken during a visit.
type breach struct {
	kind  string
	value float64
}

// checkRules returns the field rules the position breaks that have not
// been reported for this visit yet.
func checkRules(v db.OpenVisit, p Position) []breach {
	var out []breach
	g := v.Geofence
	if g.SpeedLimitKmh != nil && p.SpeedKmh != nil && !v.SpeedAlerted && *p.SpeedKmh > *g.SpeedLimitKmh {
		out = append(out, breach{db.KindSpeed, *p.SpeedKmh})
	}
	if g.MaxStayMinutes != nil && !v.MaxStayAlerted {
		inside := p.At.Sub(v.EnteredAt)
		if inside > time.Duration(*g.MaxStayMinutes)*time.Minute {
			out = append(out, breach{db.KindMaxStay, inside.Minutes()})
		}
	}
	return out
}

func record(ctx context.Context, q *db.Queries, p Position, g *db.GeofenceRef, kind string, value *float64) (db.Alarm, error) {
	params := db.CreateAlarmParams{
		UserID:     p.UserID,
		DeviceID:   p.DeviceID,
		Kind:       kind,
		Value:      value,
		Lat:        p.Lat,
		Lon:        p.Lon,
		OccurredAt: p.At,
	}
	if g != nil {
		params.GeofenceID = &g.ID
	}
	a, err := q.CreateAlarm(ctx, params)
	if err != nil {
		return a, err
	}
	a.DeviceName = p.DeviceName
	if g != nil {
		name := g.Name
		a.GeofenceName = &name
	}
	return a, nil
}

// diff returns the geofences that are in now but weren't in before
// (entered) and the ones that were in before but aren't in now (exited).
// Geofences in both are neither: the device is still inside them.
func diff(before, now []db.GeofenceRef) (entered, exited []db.GeofenceRef) {
	wasInside := make(map[uuid.UUID]bool, len(before))
	for _, g := range before {
		wasInside[g.ID] = true
	}
	isInside := make(map[uuid.UUID]bool, len(now))
	for _, g := range now {
		isInside[g.ID] = true
	}

	for _, g := range now {
		if !wasInside[g.ID] {
			entered = append(entered, g)
		}
	}
	for _, g := range before {
		if !isInside[g.ID] {
			exited = append(exited, g)
		}
	}
	return entered, exited
}
