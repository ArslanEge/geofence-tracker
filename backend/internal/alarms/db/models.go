// Code generated to match sqlc's output for queries/alarms.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"time"

	"github.com/google/uuid"
)

// Alarm kinds stored in alarms.kind.
const (
	KindEnter = "enter"
	KindExit  = "exit"
)

// GeofenceRef identifies a geofence by ID and name.
type GeofenceRef struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}

// Alarm is one geofence crossing. DeviceName and GeofenceName are filled
// in from joins (or by the alarm engine) so the browser can show them
// without extra lookups.
type Alarm struct {
	ID           uuid.UUID `json:"id"`
	UserID       uuid.UUID `json:"user_id"`
	DeviceID     uuid.UUID `json:"device_id"`
	DeviceName   string    `json:"device_name"`
	GeofenceID   uuid.UUID `json:"geofence_id"`
	GeofenceName string    `json:"geofence_name"`
	Kind         string    `json:"kind"`
	Lat          float64   `json:"lat"`
	Lon          float64   `json:"lon"`
	OccurredAt   time.Time `json:"occurred_at"`
}
