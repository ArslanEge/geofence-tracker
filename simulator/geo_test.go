package main

import (
	"encoding/json"
	"math"
	"testing"
)

func approx(a, b, tolerance float64) bool {
	return math.Abs(a-b) <= tolerance
}

func TestHaversineBerlinToParis(t *testing.T) {
	berlin := point{Lon: 13.405, Lat: 52.52}
	paris := point{Lon: 2.3522, Lat: 48.8566}

	got := haversineMeters(berlin, paris)
	// The real great-circle distance is about 878 km.
	if !approx(got, 878_000, 5_000) {
		t.Fatalf("expected ~878 km, got %.0f m", got)
	}
}

func TestPathAt(t *testing.T) {
	p := newPath([]point{{Lon: 0, Lat: 0}, {Lon: 0, Lat: 1}, {Lon: 1, Lat: 1}})

	if got := p.at(-5); got != p.points[0] {
		t.Errorf("negative distance should clamp to the start, got %+v", got)
	}
	if got := p.at(p.total + 5); got != p.points[2] {
		t.Errorf("distance past the end should clamp to the end, got %+v", got)
	}

	// Halfway along the first segment.
	mid := p.at(p.cum[1] / 2)
	if !approx(mid.Lon, 0, 1e-9) || !approx(mid.Lat, 0.5, 1e-9) {
		t.Errorf("expected (0, 0.5), got %+v", mid)
	}

	// Exactly on the middle vertex.
	if got := p.at(p.cum[1]); !approx(got.Lat, 1, 1e-9) || !approx(got.Lon, 0, 1e-9) {
		t.Errorf("expected the middle vertex, got %+v", got)
	}
}

func TestPingPong(t *testing.T) {
	cases := []struct{ traveled, want float64 }{
		{0, 0},
		{40, 40},
		{100, 100}, // reached the end
		{130, 70},  // driving back
		{200, 0},   // back at the start
		{230, 30},  // second lap
	}
	for _, c := range cases {
		if got := pingPong(c.traveled, 100); !approx(got, c.want, 1e-9) {
			t.Errorf("pingPong(%v, 100) = %v, want %v", c.traveled, got, c.want)
		}
	}
	if got := pingPong(50, 0); got != 0 {
		t.Errorf("zero-length route should stay at 0, got %v", got)
	}
}

func TestParseLineString(t *testing.T) {
	ok := json.RawMessage(`{"type":"LineString","coordinates":[[13.4,52.5],[13.41,52.51]]}`)
	points, err := parseLineString(ok)
	if err != nil || len(points) != 2 || points[0].Lon != 13.4 || points[0].Lat != 52.5 {
		t.Fatalf("unexpected result %+v, %v", points, err)
	}

	for _, bad := range []string{
		`{"type":"Polygon","coordinates":[]}`,
		`{"type":"LineString","coordinates":[[13.4,52.5]]}`,
		`{"type":"LineString","coordinates":[[13.4],[13.41,52.51]]}`,
		`nope`,
	} {
		if _, err := parseLineString(json.RawMessage(bad)); err == nil {
			t.Errorf("expected %q to be rejected", bad)
		}
	}
}
