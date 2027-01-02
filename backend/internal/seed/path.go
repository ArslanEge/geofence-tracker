package seed

import (
	"math"
	"time"
)

// xy is a point on the demo farm in metres east and north of the farm's
// origin. Working in metres keeps the farm easy to read and to change.
type xy struct{ x, y float64 }

// origin is the farm's yard, in open farmland west of Berlin.
var origin = struct{ lat, lon float64 }{52.6120, 12.9050}

const metresPerDegreeLat = 111_320.0

// toLonLat converts farm metres to [lng, lat]. Over a couple of kilometres
// a flat approximation is accurate to well under a metre.
func toLonLat(p xy) [2]float64 {
	lat := origin.lat + p.y/metresPerDegreeLat
	lon := origin.lon + p.x/(metresPerDegreeLat*math.Cos(origin.lat*math.Pi/180))
	return [2]float64{lon, lat}
}

func length(route []xy) float64 {
	total := 0.0
	for i := 1; i < len(route); i++ {
		total += math.Hypot(route[i].x-route[i-1].x, route[i].y-route[i-1].y)
	}
	return total
}

// pointAt walks d metres along the route and back again, over and over,
// like the simulator does (it drives its route to the end, turns round and
// drives it back).
func pointAt(route []xy, d float64) xy {
	total := length(route)
	if total == 0 {
		return route[0]
	}
	d = math.Mod(d, 2*total)
	if d > total {
		d = 2*total - d
	}
	for i := 1; i < len(route); i++ {
		a, b := route[i-1], route[i]
		seg := math.Hypot(b.x-a.x, b.y-a.y)
		if seg == 0 {
			continue // a repeated point
		}
		if d <= seg {
			f := d / seg
			return xy{a.x + (b.x-a.x)*f, a.y + (b.y-a.y)*f}
		}
		d -= seg
	}
	return route[len(route)-1]
}

// fix is one synthetic GPS position.
type fix struct {
	p  xy
	at time.Time
}

// drive returns a fix every step from start to end while driving route at
// speedKmh. The drive is laid out backwards from end, so the last fix is
// the route's first point: a machine that the simulator picks up afterwards
// carries on from exactly where its history stops. Fixes inside a gap are
// left out, as if the tracker had been silent.
func drive(route []xy, speedKmh float64, start, end time.Time, step time.Duration, gaps ...[2]time.Time) []fix {
	mps := speedKmh / 3.6
	var fixes []fix
	add := func(t time.Time) {
		if !inGap(t, gaps) {
			fixes = append(fixes, fix{p: pointAt(route, mps*end.Sub(t).Seconds()), at: t})
		}
	}
	t := start
	for ; t.Before(end); t = t.Add(step) {
		add(t)
	}
	add(end) // always finish on the route's first point
	return fixes
}

func inGap(t time.Time, gaps [][2]time.Time) bool {
	for _, g := range gaps {
		if !t.Before(g[0]) && t.Before(g[1]) {
			return true
		}
	}
	return false
}
