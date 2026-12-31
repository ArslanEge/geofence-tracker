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
}
