// Code generated to match sqlc's output for queries/reports.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import "github.com/google/uuid"

// MachineStats is one machine's figures over a time range.
type MachineStats struct {
	DeviceID      uuid.UUID `json:"device_id"`
	DeviceName    string    `json:"device_name"`
	Kind          string    `json:"kind"`
	Positions     int64     `json:"positions"`
	DistanceM     float64   `json:"distance_m"`
	MovingSec     float64   `json:"moving_s"`
	MaxSpeedKmh   *float64  `json:"max_speed_kmh"`
	InsideSec     float64   `json:"time_in_fields_s"`
	FieldsVisited int64     `json:"fields_visited"`
	Alerts        int64     `json:"alerts"`
	RuleBreaks    int64     `json:"rule_breaks"`
}

// AlertCount is the number of alerts of one kind in one hour of the range
// (hour 0 starts at "since").
type AlertCount struct {
	Kind  string
	Hour  int
	Count int64
}
