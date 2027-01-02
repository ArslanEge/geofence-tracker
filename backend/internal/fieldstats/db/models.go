// Code generated to match sqlc's output for queries/fieldstats.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Coverage is how much of a field the machines worked in a time range.
type Coverage struct {
	GeofenceID uuid.UUID `json:"geofence_id"`
	AreaHa     float64   `json:"area_ha"`
	WorkedHa   float64   `json:"worked_ha"`
	// WorkedArea is the worked part of the field as GeoJSON, only filled
	// in when asked for (it can be large). nil when nothing was worked.
	WorkedArea json.RawMessage `json:"worked_area,omitempty"`
}

// MachineCoverage is how much field ground one machine worked in a time
// range. WorkedArea is nil when it worked none.
type MachineCoverage struct {
	WorkedHa   float64         `json:"worked_ha"`
	WorkedArea json.RawMessage `json:"worked_area,omitempty"`
}

// Visit is one stay of a machine in a field. ExitedAt is nil while the
// machine is still inside.
type Visit struct {
	DeviceID     uuid.UUID  `json:"device_id"`
	DeviceName   string     `json:"device_name"`
	GeofenceID   uuid.UUID  `json:"geofence_id"`
	GeofenceName string     `json:"geofence_name"`
	EnteredAt    time.Time  `json:"entered_at"`
	ExitedAt     *time.Time `json:"exited_at"`
}
