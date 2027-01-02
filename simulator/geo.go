package main

import (
	"encoding/json"
	"errors"
	"math"
)

const earthRadiusMeters = 6371000.0

// point is a WGS84 coordinate. GeoJSON orders it [lng, lat].
type point struct {
	Lon, Lat float64
}

// haversineMeters is the great-circle distance between two points.
func haversineMeters(a, b point) float64 {
	lat1 := a.Lat * math.Pi / 180
	lat2 := b.Lat * math.Pi / 180
	dLat := (b.Lat - a.Lat) * math.Pi / 180
	dLon := (b.Lon - a.Lon) * math.Pi / 180

	h := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1)*math.Cos(lat2)*math.Sin(dLon/2)*math.Sin(dLon/2)
	return 2 * earthRadiusMeters * math.Asin(math.Sqrt(h))
}

// path is a route prepared for "where am I after d meters?" lookups.
type path struct {
	points []point
	cum    []float64 // cum[i] = meters from points[0] to points[i]
	total  float64
}

func newPath(points []point) path {
	cum := make([]float64, len(points))
	for i := 1; i < len(points); i++ {
		cum[i] = cum[i-1] + haversineMeters(points[i-1], points[i])
	}
	return path{points: points, cum: cum, total: cum[len(cum)-1]}
}

// at returns the position d meters along the path, clamped to its ends.
// Within a segment it interpolates linearly in lng/lat, which is accurate
// enough for the short segments of a hand-drawn route.
func (p path) at(d float64) point {
	if d <= 0 {
		return p.points[0]
	}
	if d >= p.total {
		return p.points[len(p.points)-1]
	}
	for i := 1; i < len(p.points); i++ {
		if d <= p.cum[i] {
			segLen := p.cum[i] - p.cum[i-1]
			if segLen == 0 {
				return p.points[i]
			}
			t := (d - p.cum[i-1]) / segLen
			a, b := p.points[i-1], p.points[i]
			return point{Lon: a.Lon + (b.Lon-a.Lon)*t, Lat: a.Lat + (b.Lat-a.Lat)*t}
		}
	}
	return p.points[len(p.points)-1]
}

// locate returns how many meters along the path its point closest to pos
// is. The simulator uses it to carry on from where a machine last was
// instead of jumping back to the start of its route. Each segment is
// treated as flat, in meters around its own latitude.
func (p path) locate(pos point) float64 {
	best, bestDist := 0.0, math.Inf(1)
	for i := 1; i < len(p.points); i++ {
		a, b := p.points[i-1], p.points[i]
		// Local east/north meters with a as the origin.
		mPerLon := earthRadiusMeters * math.Pi / 180 * math.Cos(a.Lat*math.Pi/180)
		mPerLat := earthRadiusMeters * math.Pi / 180
		bx, by := (b.Lon-a.Lon)*mPerLon, (b.Lat-a.Lat)*mPerLat
		px, py := (pos.Lon-a.Lon)*mPerLon, (pos.Lat-a.Lat)*mPerLat

		t := 0.0
		if l2 := bx*bx + by*by; l2 > 0 {
			t = math.Max(0, math.Min(1, (px*bx+py*by)/l2))
		}
		dist := math.Hypot(px-t*bx, py-t*by)
		if dist < bestDist {
			bestDist = dist
			best = p.cum[i-1] + t*(p.cum[i]-p.cum[i-1])
		}
	}
	return best
}

// pingPong maps an ever-growing travelled distance onto a route that is
// driven to its end and then back to its start, over and over - like a
// tractor working a field. It returns the distance from the route's start.
func pingPong(traveled, total float64) float64 {
	if total <= 0 {
		return 0
	}
	t := math.Mod(traveled, 2*total)
	if t > total {
		return 2*total - t
	}
	return t
}

// parseLineString decodes a GeoJSON LineString into points.
func parseLineString(raw json.RawMessage) ([]point, error) {
	var ls struct {
		Type        string      `json:"type"`
		Coordinates [][]float64 `json:"coordinates"`
	}
	if err := json.Unmarshal(raw, &ls); err != nil {
		return nil, err
	}
	if ls.Type != "LineString" || len(ls.Coordinates) < 2 {
		return nil, errors.New("route must be a GeoJSON LineString with at least two points")
	}

	points := make([]point, 0, len(ls.Coordinates))
	for _, c := range ls.Coordinates {
		if len(c) < 2 {
			return nil, errors.New("route contains an invalid coordinate")
		}
		points = append(points, point{Lon: c[0], Lat: c[1]})
	}
	return points, nil
}
