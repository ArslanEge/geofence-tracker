package fieldstats

import (
	"math"
	"testing"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/fieldstats/db"
)

func at(h, m int) time.Time      { return time.Date(2027, 1, 1, h, m, 0, 0, time.UTC) }
func ptr(t time.Time) *time.Time { return &t }

func TestSummarize(t *testing.T) {
	tractor, drone := uuid.New(), uuid.New()
	since, until, now := at(0, 0), at(24, 0), at(14, 0)

	visits := []db.Visit{
		// 09:30-10:15: 30 minutes in hour 9, 15 in hour 10.
		{DeviceID: tractor, DeviceName: "Tractor 1", EnteredAt: at(9, 30), ExitedAt: ptr(at(10, 15))},
		// Started yesterday, counted from midnight: 00:00-00:20.
		{DeviceID: tractor, DeviceName: "Tractor 1", EnteredAt: at(-1, 0), ExitedAt: ptr(at(0, 20))},
		// Still inside: counted until now.
		{DeviceID: drone, DeviceName: "Drone 5", EnteredAt: at(13, 0), ExitedAt: nil},
	}

	machines, hours := Summarize(visits, since, until, now)

	if len(hours) != 24 {
		t.Fatalf("got %d hour slots, want 24", len(hours))
	}
	wantMinutes := map[int]float64{0: 20, 9: 30, 10: 15, 13: 60}
	for i, h := range hours {
		if math.Abs(h.MachineMinutes-wantMinutes[i]) > 1e-9 {
			t.Errorf("hour %d: %.1f machine minutes, want %.1f", i, h.MachineMinutes, wantMinutes[i])
		}
	}

	if len(machines) != 2 {
		t.Fatalf("got %d machines, want 2", len(machines))
	}
	// Sorted by time inside: the tractor's 65 minutes before the drone's 60.
	if machines[0].DeviceID != tractor || machines[0].Visits != 2 || machines[0].TimeInsideSec != 65*60 {
		t.Errorf("first machine: %+v, want the tractor with 2 visits and 3900 s", machines[0])
	}
	if machines[1].DeviceID != drone || machines[1].TimeInsideSec != 3600 {
		t.Errorf("second machine: %+v, want the drone with 3600 s", machines[1])
	}
}

func TestTimeline(t *testing.T) {
	a, b := uuid.New(), uuid.New()
	lanes := Timeline([]db.Visit{
		{DeviceID: a, DeviceName: "A", EnteredAt: at(8, 0)},
		{DeviceID: b, DeviceName: "B", EnteredAt: at(9, 0)},
		{DeviceID: a, DeviceName: "A", EnteredAt: at(10, 0)},
	})
	if len(lanes) != 2 || lanes[0].DeviceID != a || len(lanes[0].Visits) != 2 || len(lanes[1].Visits) != 1 {
		t.Errorf("unexpected lanes: %+v", lanes)
	}
}
