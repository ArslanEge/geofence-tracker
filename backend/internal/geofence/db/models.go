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
}
