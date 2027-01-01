// Code generated to match sqlc's output for queries/geofences.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Area is the geofence's polygon boundary as raw GeoJSON, ready to hand
// straight to a map library like MapLibre GL JS on the frontend.
type Geofence struct {
	ID        uuid.UUID       `json:"id"`
	UserID    uuid.UUID       `json:"user_id"`
	Name      string          `json:"name"`
	Area      json.RawMessage `json:"area"`
	CreatedAt time.Time       `json:"created_at"`
	// Rules; nil means the rule is off.
	SpeedLimitKmh  *float64 `json:"speed_limit_kmh"`
	MaxStayMinutes *int32   `json:"max_stay_minutes"`
	// AreaHa is the field's area in hectares, measured on the earth's
	// surface (PostGIS geography), not in degrees.
	AreaHa float64 `json:"area_ha"`
	// MachinesInside counts the machines inside the field right now (open
	// visits, see internal/alarms).
	MachinesInside int64 `json:"machines_inside"`
}
