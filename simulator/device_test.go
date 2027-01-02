package main

import (
	"math"
	"testing"
)

func TestSetSpeedKmh(t *testing.T) {
	var d simDevice
	if !d.setSpeedKmh(36) {
		t.Fatal("first speed should count as a change")
	}
	if got := d.speed(); got != 10 {
		t.Errorf("36 km/h = %v m/s, want 10", got)
	}
	if d.setSpeedKmh(36) {
		t.Error("the same speed again should not count as a change")
	}
	if !d.setSpeedKmh(18) || d.speed() != 5 {
		t.Errorf("18 km/h: got %v m/s, want 5", d.speed())
	}
}

// An L-shaped route near Berlin: 1 km north, then 1 km east (roughly).
func testPath() path {
	return newPath([]point{{Lon: 13.0, Lat: 52.6}, {Lon: 13.0, Lat: 52.609}, {Lon: 13.0148, Lat: 52.609}})
}

func TestLocate(t *testing.T) {
	p := testPath()
	cases := []struct {
		name string
		pos  point
		want float64
	}{
		{"start", point{Lon: 13.0, Lat: 52.6}, 0},
		{"end", point{Lon: 13.0148, Lat: 52.609}, p.total},
		{"halfway up the first leg, a little off to the side", point{Lon: 13.0003, Lat: 52.6045}, p.cum[1] / 2},
		{"far before the start", point{Lon: 13.0, Lat: 52.5}, 0},
	}
	for _, c := range cases {
		if got := p.locate(c.pos); math.Abs(got-c.want) > 2 {
			t.Errorf("%s: locate = %.1f m, want %.1f m", c.name, got, c.want)
		}
	}
	// A point on the route comes back to the same point.
	for _, d := range []float64{0, 250, 999, 1500, p.total} {
		if got := p.locate(p.at(d)); math.Abs(got-d) > 1 {
			t.Errorf("locate(at(%.0f)) = %.1f", d, got)
		}
	}
}
