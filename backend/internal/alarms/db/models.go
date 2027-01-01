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
	KindEnter    = "enter"
	KindExit     = "exit"
	KindSpeed    = "speed"
	KindMaxStay  = "max_stay"
	KindNoSignal = "no_signal"
)

// Kinds lists every alarm kind, for validating filters.
var Kinds = []string{KindEnter, KindExit, KindSpeed, KindMaxStay, KindNoSignal}

// GeofenceRef identifies a geofence by ID and name, with its rules.
type GeofenceRef struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	SpeedLimitKmh  *float64  `json:"speed_limit_kmh"`
	MaxStayMinutes *int32    `json:"max_stay_minutes"`
}

// OpenVisit is a machine's current stay in a field (exited_at IS NULL).
type OpenVisit struct {
	VisitID        int64
	Geofence       GeofenceRef
	EnteredAt      time.Time
	SpeedAlerted   bool
	MaxStayAlerted bool
}

// Alarm is one alert. DeviceName and GeofenceName are filled in from joins
// (or by the alarm engine) so the browser can show them without extra
// lookups. GeofenceID and GeofenceName are nil for a no-signal alert.
type Alarm struct {
	ID           uuid.UUID  `json:"id"`
	UserID       uuid.UUID  `json:"user_id"`
	DeviceID     uuid.UUID  `json:"device_id"`
	DeviceName   string     `json:"device_name"`
	GeofenceID   *uuid.UUID `json:"geofence_id"`
	GeofenceName *string    `json:"geofence_name"`
	Kind         string     `json:"kind"`
	// Value is the measured number behind the alert: km/h for "speed",
	// minutes inside for "max_stay", seconds since the last position for
	// "no_signal". nil for "enter" and "exit".
	Value      *float64   `json:"value"`
	Lat        float64    `json:"lat"`
	Lon        float64    `json:"lon"`
	OccurredAt time.Time  `json:"occurred_at"`
	ReviewedAt *time.Time `json:"reviewed_at"`
}
