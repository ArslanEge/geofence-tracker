package reports

import (
	"strings"
	"testing"

	"github.com/google/uuid"

	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/reports/db"
)

func TestSummarizeMachines(t *testing.T) {
	devices := []devicesdb.Device{
		{Status: devicesdb.StatusWorking},
		{Status: devicesdb.StatusWorking},
		{Status: devicesdb.StatusPaused},
		{Status: devicesdb.StatusNoSignal},
		{Status: devicesdb.StatusStopped},
	}
	s := summarizeMachines(devices)
	if s.Total != 5 || s.Working != 2 || s.Paused != 1 || s.NoSignal != 1 || s.Stopped != 1 {
		t.Errorf("unexpected summary %+v", s)
	}
}

func TestSummarizeAlerts(t *testing.T) {
	s := summarizeAlerts([]db.AlertCount{
		{Kind: "enter", Hour: 9, Count: 3},
		{Kind: "exit", Hour: 9, Count: 2},
		{Kind: "speed", Hour: 13, Count: 1},
		{Kind: "enter", Hour: 30, Count: 7}, // outside the range: counted, not bucketed
	}, 24)

	if s.Total != 13 || s.ByKind["enter"] != 10 || s.ByKind["max_stay"] != 0 {
		t.Errorf("unexpected totals %+v", s)
	}
	if len(s.Hourly) != 24 || s.Hourly[9] != 5 || s.Hourly[13] != 1 {
		t.Errorf("unexpected hourly %v", s.Hourly)
	}
}

func TestWriteCSV(t *testing.T) {
	top := 31.2
	rows := reportRows([]db.MachineStats{
		{DeviceID: uuid.New(), DeviceName: "Tractor 1", Kind: "tractor", Positions: 600,
			DistanceM: 5000, MovingSec: 600, MaxSpeedKmh: &top, InsideSec: 900, FieldsVisited: 2, Alerts: 4, RuleBreaks: 1},
		{DeviceID: uuid.New(), DeviceName: "Seeder, 6", Kind: "seeder"},
	})

	var b strings.Builder
	if err := WriteCSV(&b, rows); err != nil {
		t.Fatal(err)
	}
	want := strings.Join([]string{
		"machine,kind,distance_km,moving_min,avg_moving_speed_kmh,max_speed_kmh,time_in_fields_min,fields_visited,alerts,rule_breaks,positions",
		"Tractor 1,tractor,5.00,10.0,30.0,31.2,15.0,2,4,1,600",
		`"Seeder, 6",seeder,0.00,0.0,,,0.0,0,0,0,0`,
		"",
	}, "\n")
	if b.String() != want {
		t.Errorf("got\n%s\nwant\n%s", b.String(), want)
	}
}
