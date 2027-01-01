// Package reports builds the dashboard summary and the daily report. Both
// are worked out from stored positions, visits and alerts over a time
// range (see internal/timerange); nothing here is estimated.
package reports

import (
	"encoding/csv"
	"fmt"
	"io"
	"math"
	"sort"

	alarmsdb "geofence-tracker/backend/internal/alarms/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	fieldstatsdb "geofence-tracker/backend/internal/fieldstats/db"
	"geofence-tracker/backend/internal/reports/db"
)

// MachineSummary counts the user's machines by status.
type MachineSummary struct {
	Total    int `json:"total"`
	Working  int `json:"working"`
	Paused   int `json:"paused"`
	Stopped  int `json:"stopped"`
	NoSignal int `json:"no_signal"`
	// InAField is how many are inside at least one field right now.
	InAField int64 `json:"in_a_field"`
}

func summarizeMachines(devices []devicesdb.Device) MachineSummary {
	s := MachineSummary{Total: len(devices)}
	for _, d := range devices {
		switch d.Status {
		case devicesdb.StatusWorking:
			s.Working++
		case devicesdb.StatusPaused:
			s.Paused++
		case devicesdb.StatusNoSignal:
			s.NoSignal++
		default:
			s.Stopped++
		}
	}
	return s
}

// AlertSummary is the alerts of the range.
type AlertSummary struct {
	Total  int64            `json:"total"`
	ByKind map[string]int64 `json:"by_kind"`
	// Hourly[i] counts the alerts in the i-th hour after "since".
	Hourly []int64 `json:"hourly"`
	// PreviousPeriod counts the alerts in the range of the same length
	// just before this one (yesterday, for a day).
	PreviousPeriod int64 `json:"previous_period"`
	// Unreviewed counts every alert not reviewed yet, of any date.
	Unreviewed int64 `json:"unreviewed"`
}

func summarizeAlerts(counts []db.AlertCount, hours int) AlertSummary {
	s := AlertSummary{ByKind: map[string]int64{}, Hourly: make([]int64, hours)}
	for _, k := range alarmsdb.Kinds {
		s.ByKind[k] = 0
	}
	for _, c := range counts {
		s.Total += c.Count
		s.ByKind[c.Kind] += c.Count
		if c.Hour >= 0 && c.Hour < hours {
			s.Hourly[c.Hour] += c.Count
		}
	}
	return s
}

// MachineDistance is how far one machine drove in the range.
type MachineDistance struct {
	DeviceID   string  `json:"device_id"`
	DeviceName string  `json:"device_name"`
	DistanceM  float64 `json:"distance_m"`
}

// DistanceSummary is how far the machines drove in the range.
type DistanceSummary struct {
	TotalM float64 `json:"total_m"`
	// Machines is sorted by distance, longest first.
	Machines []MachineDistance `json:"machines"`
}

func summarizeDistance(stats []db.MachineStats) DistanceSummary {
	s := DistanceSummary{Machines: make([]MachineDistance, 0, len(stats))}
	for _, m := range stats {
		s.TotalM += m.DistanceM
		s.Machines = append(s.Machines, MachineDistance{
			DeviceID: m.DeviceID.String(), DeviceName: m.DeviceName, DistanceM: m.DistanceM,
		})
	}
	sort.SliceStable(s.Machines, func(i, j int) bool { return s.Machines[i].DistanceM > s.Machines[j].DistanceM })
	return s
}

// FieldSummary is the user's fields and how much of them was worked.
type FieldSummary struct {
	Total    int     `json:"total"`
	AreaHa   float64 `json:"area_ha"`
	WorkedHa float64 `json:"worked_ha"`
}

func summarizeFields(coverage []fieldstatsdb.Coverage) FieldSummary {
	s := FieldSummary{Total: len(coverage)}
	for _, c := range coverage {
		s.AreaHa += c.AreaHa
		s.WorkedHa += c.WorkedHa
	}
	return s
}

// ReportRow is one machine's line in the daily report.
type ReportRow struct {
	db.MachineStats
	// AvgMovingSpeedKmh is the distance over the time spent moving; nil if
	// the machine did not move.
	AvgMovingSpeedKmh *float64 `json:"avg_moving_speed_kmh"`
}

func reportRows(stats []db.MachineStats) []ReportRow {
	rows := make([]ReportRow, len(stats))
	for i, m := range stats {
		rows[i] = ReportRow{MachineStats: m}
		if m.MovingSec > 0 {
			avg := m.DistanceM / m.MovingSec * 3.6
			rows[i].AvgMovingSpeedKmh = &avg
		}
	}
	return rows
}

var csvHeader = []string{
	"machine", "kind", "distance_km", "moving_min", "avg_moving_speed_kmh", "max_speed_kmh",
	"time_in_fields_min", "fields_visited", "alerts", "rule_breaks", "positions",
}

func round(v float64, places int) string {
	p := math.Pow(10, float64(places))
	return fmt.Sprintf("%.*f", places, math.Round(v*p)/p)
}

func optional(v *float64, places int) string {
	if v == nil {
		return ""
	}
	return round(*v, places)
}

// WriteCSV writes the report as CSV, one machine per line. Empty cells
// mean the value could not be worked out (e.g. no speed without movement).
func WriteCSV(w io.Writer, rows []ReportRow) error {
	cw := csv.NewWriter(w)
	if err := cw.Write(csvHeader); err != nil {
		return err
	}
	for _, r := range rows {
		record := []string{
			r.DeviceName,
			r.Kind,
			round(r.DistanceM/1000, 2),
			round(r.MovingSec/60, 1),
			optional(r.AvgMovingSpeedKmh, 1),
			optional(r.MaxSpeedKmh, 1),
			round(r.InsideSec/60, 1),
			fmt.Sprint(r.FieldsVisited),
			fmt.Sprint(r.Alerts),
			fmt.Sprint(r.RuleBreaks),
			fmt.Sprint(r.Positions),
		}
		if err := cw.Write(record); err != nil {
			return err
		}
	}
	cw.Flush()
	return cw.Error()
}
