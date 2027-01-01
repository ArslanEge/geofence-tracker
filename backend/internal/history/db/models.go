// Code generated to match sqlc's output for queries/history.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import "time"

// Point is one recorded position of a device.
type Point struct {
	Lat        float64   `json:"lat"`
	Lon        float64   `json:"lon"`
	RecordedAt time.Time `json:"timestamp"`
	// SpeedKmh is nil for the first position and after long gaps.
	SpeedKmh *float64 `json:"speed_kmh"`
}
