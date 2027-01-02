// Code generated to match sqlc's output for queries/devices.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"encoding/json"
	"time"

	"github.com/google/uuid"
)

// Simulation states stored in devices.sim_status.
const (
	SimStatusStopped = "stopped"
	SimStatusRunning = "running"
	SimStatusPaused  = "paused"
)

// Machine kinds stored in devices.kind. They are labels only.
var Kinds = []string{"tractor", "harvester", "sprayer", "seeder", "mower", "drone", "other"}

type Device struct {
	ID     uuid.UUID `json:"id"`
	UserID uuid.UUID `json:"user_id"`
	Name   string    `json:"name"`
	// Route is the GeoJSON LineString the simulated device drives along.
	// It is nil (serialized as null) until the user draws a route.
	Route     json.RawMessage `json:"route"`
	SimStatus string          `json:"sim_status"`
	// LastLat/LastLon/LastSeenAt are nil until the device's first telemetry
	// message arrives (see internal/telemetry), so they are pointers rather
	// than plain float64/time.Time - that is how a SQL NULL comes back.
	LastLat    *float64   `json:"last_lat"`
	LastLon    *float64   `json:"last_lon"`
	LastSeenAt *time.Time `json:"last_seen_at"`
	CreatedAt  time.Time  `json:"created_at"`

	Kind          string  `json:"kind"`
	WorkingWidthM float64 `json:"working_width_m"`
	// SimSpeedKmh is how fast the simulator drives the machine.
	SimSpeedKmh float64 `json:"sim_speed_kmh"`
	// Speed and direction between the last two positions (see
	// internal/geo); nil until they can be worked out.
	LastSpeedKmh   *float64 `json:"last_speed_kmh"`
	LastHeadingDeg *float64 `json:"last_heading_deg"`
	// RouteProgress is how far along its route the machine is, from 0 at
	// the first point to 1 at the last (PostGIS ST_LineLocatePoint). nil
	// without a route or a position.
	RouteProgress *float64 `json:"route_progress"`
	// Status is worked out when the device is read, see StatusOf.
	Status string `json:"status"`
}
