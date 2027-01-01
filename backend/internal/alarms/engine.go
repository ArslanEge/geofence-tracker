// Package alarms raises an alarm whenever a device crosses one of its
// owner's geofences: "enter" when it moves inside, "exit" when it leaves.
//
// Every user's geofences apply to all of that user's devices.
package alarms

import (
	"context"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/alarms/db"
)

// Position is a device's newly reported position.
type Position struct {
	UserID     uuid.UUID
	DeviceID   uuid.UUID
	DeviceName string
	Lat        float64
	Lon        float64
	At         time.Time
}

// Evaluate compares p with the geofences the device was inside before,
// records every crossing and returns the new alarms (with names filled in).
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
	before, err := q.ListDeviceGeofenceState(ctx, p.DeviceID)
	if err != nil {
		return nil, err
	}

	entered, exited := diff(before, inside)
	alarms := []db.Alarm{}

	for _, g := range entered {
		if err := q.EnterGeofence(ctx, p.DeviceID, g.ID, p.At); err != nil {
			return nil, err
		}
		a, err := record(ctx, q, p, g, db.KindEnter)
		if err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}

	for _, g := range exited {
		if err := q.ExitGeofence(ctx, p.DeviceID, g.ID); err != nil {
			return nil, err
		}
		a, err := record(ctx, q, p, g, db.KindExit)
		if err != nil {
			return nil, err
		}
		alarms = append(alarms, a)
	}

	return alarms, nil
}

func record(ctx context.Context, q *db.Queries, p Position, g db.GeofenceRef, kind string) (db.Alarm, error) {
	a, err := q.CreateAlarm(ctx, db.CreateAlarmParams{
		UserID:     p.UserID,
		DeviceID:   p.DeviceID,
		GeofenceID: g.ID,
		Kind:       kind,
		Lat:        p.Lat,
		Lon:        p.Lon,
		OccurredAt: p.At,
	})
	if err != nil {
		return a, err
	}
	a.DeviceName = p.DeviceName
	a.GeofenceName = g.Name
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
