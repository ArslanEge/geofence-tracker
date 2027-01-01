// Package geo holds the small amount of spherical geometry the backend
// needs in Go: distance, direction and speed between two GPS fixes. The
// heavier work (areas, buffers, intersections) is done by PostGIS.
package geo

import (
	"math"
	"time"
)

const earthRadiusM = 6_371_008.8

// Fix is one reported position.
type Fix struct {
	Lat, Lon float64
	At       time.Time
}

func radians(deg float64) float64 { return deg * math.Pi / 180 }

// DistanceM is the great-circle (haversine) distance between two points in
// metres. Over the few metres between two fixes it matches PostGIS's
// geography distance to well under a centimetre.
func DistanceM(lat1, lon1, lat2, lon2 float64) float64 {
	dLat := radians(lat2 - lat1)
	dLon := radians(lon2 - lon1)
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(radians(lat1))*math.Cos(radians(lat2))*math.Sin(dLon/2)*math.Sin(dLon/2)
	return 2 * earthRadiusM * math.Asin(math.Min(1, math.Sqrt(a)))
}

// BearingDeg is the initial direction of travel from the first point to the
// second: 0 is north, 90 east, 180 south, 270 west.
func BearingDeg(lat1, lon1, lat2, lon2 float64) float64 {
	φ1, φ2 := radians(lat1), radians(lat2)
	dLon := radians(lon2 - lon1)
	y := math.Sin(dLon) * math.Cos(φ2)
	x := math.Cos(φ1)*math.Sin(φ2) - math.Sin(φ1)*math.Cos(φ2)*math.Cos(dLon)
	deg := math.Atan2(y, x) * 180 / math.Pi
	return math.Mod(deg+360, 360)
}

// MaxGap is the longest time between two fixes that still counts as one
// continuous drive. Over a longer gap the machine may have been switched
// off, so no speed is worked out and the distance is not counted.
const MaxGap = 2 * time.Minute

// minMoveM is how far a machine has to move for its direction to be
// worked out. Below that, GPS jitter would make the heading jump around.
const minMoveM = 0.5

// Motion is the speed and heading between two consecutive fixes.
type Motion struct {
	// SpeedKmh is nil when it can't be known: no earlier fix, the fixes are
	// out of order, or they are more than MaxGap apart.
	SpeedKmh *float64
	// HeadingDeg is nil when the machine did not move far enough to tell
	// its direction; callers keep the previous heading then.
	HeadingDeg *float64
}

// MotionBetween works out the speed and heading from prev to next. prev is
// nil for a machine's first fix.
func MotionBetween(prev *Fix, next Fix) Motion {
	if prev == nil {
		return Motion{}
	}
	dt := next.At.Sub(prev.At)
	if dt <= 0 || dt > MaxGap {
		return Motion{}
	}

	dist := DistanceM(prev.Lat, prev.Lon, next.Lat, next.Lon)
	speed := dist / dt.Seconds() * 3.6
	m := Motion{SpeedKmh: &speed}
	if dist >= minMoveM {
		heading := BearingDeg(prev.Lat, prev.Lon, next.Lat, next.Lon)
		m.HeadingDeg = &heading
	}
	return m
}
