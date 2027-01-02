package devices

import (
	"encoding/json"
	"testing"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/simcontrol"
)

// fakeSim records what would have been sent to the simulator.
type fakeSim struct {
	published map[uuid.UUID]simcontrol.Command
	cleared   []uuid.UUID
}

func newFakeSim() *fakeSim {
	return &fakeSim{published: map[uuid.UUID]simcontrol.Command{}}
}

func (f *fakeSim) Publish(id uuid.UUID, cmd simcontrol.Command) error {
	f.published[id] = cmd
	return nil
}

func (f *fakeSim) Clear(id uuid.UUID) error {
	f.cleared = append(f.cleared, id)
	return nil
}

var testRoute = json.RawMessage(`{"type":"LineString","coordinates":[[13.4,52.5],[13.41,52.51]]}`)

func TestSyncDevicePublishesRunningAndPaused(t *testing.T) {
	for _, status := range []string{db.SimStatusRunning, db.SimStatusPaused} {
		sim := newFakeSim()
		d := db.Device{ID: uuid.New(), Route: testRoute, SimStatus: status, SimSpeedKmh: 12}

		if err := syncDevice(sim, d); err != nil {
			t.Fatalf("%s: unexpected error: %v", status, err)
		}
		cmd, ok := sim.published[d.ID]
		if !ok {
			t.Fatalf("%s: expected a published command", status)
		}
		if cmd.State != status || string(cmd.Route) != string(testRoute) || cmd.SpeedKmh != 12 {
			t.Errorf("%s: unexpected command %+v", status, cmd)
		}
	}
}

func TestSyncDeviceSendsTheLastPosition(t *testing.T) {
	lat, lon := 52.61, 12.9
	sim := newFakeSim()
	d := db.Device{ID: uuid.New(), Route: testRoute, SimStatus: db.SimStatusRunning, SimSpeedKmh: 12, LastLat: &lat, LastLon: &lon}
	if err := syncDevice(sim, d); err != nil {
		t.Fatal(err)
	}
	from := sim.published[d.ID].From
	if from == nil || from.Lat != lat || from.Lon != lon {
		t.Errorf("command From = %+v, want %v, %v", from, lat, lon)
	}

	// A machine that never reported starts at the beginning of its route.
	d2 := db.Device{ID: uuid.New(), Route: testRoute, SimStatus: db.SimStatusRunning, SimSpeedKmh: 12}
	if err := syncDevice(sim, d2); err != nil {
		t.Fatal(err)
	}
	if sim.published[d2.ID].From != nil {
		t.Error("a machine without a position got a From")
	}
}

func TestSyncDeviceClearsWhenStoppedOrWithoutRoute(t *testing.T) {
	cases := []db.Device{
		{ID: uuid.New(), Route: testRoute, SimStatus: db.SimStatusStopped},
		{ID: uuid.New(), Route: nil, SimStatus: db.SimStatusRunning},
	}
	for _, d := range cases {
		sim := newFakeSim()
		if err := syncDevice(sim, d); err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if len(sim.published) != 0 || len(sim.cleared) != 1 || sim.cleared[0] != d.ID {
			t.Errorf("device %+v: expected only a clear, got published=%v cleared=%v", d, sim.published, sim.cleared)
		}
	}
}

func TestValidateRoute(t *testing.T) {
	valid := []string{
		`{"type":"LineString","coordinates":[[13.4,52.5],[13.41,52.51]]}`,
	}
	invalid := []string{
		`{"type":"Polygon","coordinates":[[[13.4,52.5],[13.41,52.51],[13.4,52.5]]]}`,
		`{"type":"LineString","coordinates":[[13.4,52.5]]}`,
		`{"type":"LineString","coordinates":[[200,52.5],[13.41,52.51]]}`,
		`not json`,
		``,
	}
	for _, s := range valid {
		if err := validateRoute(json.RawMessage(s)); err != nil {
			t.Errorf("expected %s to be valid, got %v", s, err)
		}
	}
	for _, s := range invalid {
		if err := validateRoute(json.RawMessage(s)); err == nil {
			t.Errorf("expected %q to be rejected", s)
		}
	}
}
