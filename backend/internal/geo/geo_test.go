package geo

import (
	"math"
	"testing"
	"time"
)

func near(got, want, tolerance float64) bool { return math.Abs(got-want) <= tolerance }

func TestDistanceM(t *testing.T) {
	// One degree of latitude is about 111.2 km everywhere.
	if d := DistanceM(52, 13, 53, 13); !near(d, 111_195, 50) {
		t.Errorf("one degree of latitude = %.0f m, want about 111195", d)
	}
	if d := DistanceM(52.52, 13.405, 52.52, 13.405); d != 0 {
		t.Errorf("same point = %f m, want 0", d)
	}
}

func TestBearingDeg(t *testing.T) {
	cases := []struct {
		name                   string
		lat1, lon1, lat2, lon2 float64
		want                   float64
	}{
		{"north", 52, 13, 52.01, 13, 0},
		{"east", 52, 13, 52, 13.01, 90},
		{"south", 52, 13, 51.99, 13, 180},
		{"west", 52, 13, 52, 12.99, 270},
	}
	for _, c := range cases {
		if got := BearingDeg(c.lat1, c.lon1, c.lat2, c.lon2); !near(got, c.want, 0.01) {
			t.Errorf("%s: got %.3f, want %.0f", c.name, got, c.want)
		}
	}
}

func TestMotionBetween(t *testing.T) {
	start := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	prev := Fix{Lat: 52.52, Lon: 13.40, At: start}

	// 100 m north in 12 s is 30 km/h.
	north := Fix{Lat: 52.52 + 100.0/111_195, Lon: 13.40, At: start.Add(12 * time.Second)}
	m := MotionBetween(&prev, north)
	if m.SpeedKmh == nil || !near(*m.SpeedKmh, 30, 0.1) {
		t.Fatalf("speed = %v, want 30 km/h", m.SpeedKmh)
	}
	if m.HeadingDeg == nil || !near(*m.HeadingDeg, 0, 0.01) {
		t.Fatalf("heading = %v, want 0", m.HeadingDeg)
	}

	if m := MotionBetween(nil, north); m.SpeedKmh != nil || m.HeadingDeg != nil {
		t.Errorf("first fix: want no speed and no heading, got %+v", m)
	}

	late := north
	late.At = start.Add(MaxGap + time.Second)
	if m := MotionBetween(&prev, late); m.SpeedKmh != nil {
		t.Errorf("after a long gap: want no speed, got %v", *m.SpeedKmh)
	}

	older := north
	older.At = start.Add(-time.Second)
	if m := MotionBetween(&prev, older); m.SpeedKmh != nil {
		t.Errorf("out of order: want no speed, got %v", *m.SpeedKmh)
	}

	still := Fix{Lat: prev.Lat, Lon: prev.Lon, At: start.Add(time.Second)}
	m = MotionBetween(&prev, still)
	if m.SpeedKmh == nil || *m.SpeedKmh != 0 {
		t.Errorf("standing still: want speed 0, got %v", m.SpeedKmh)
	}
	if m.HeadingDeg != nil {
		t.Errorf("standing still: want no heading, got %v", *m.HeadingDeg)
	}
}
