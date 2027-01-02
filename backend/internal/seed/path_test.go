package seed

import (
	"math"
	"testing"
	"time"
)

func TestPointAtDrivesThereAndBack(t *testing.T) {
	route := []xy{{0, 0}, {100, 0}, {100, 50}}
	cases := []struct {
		d    float64
		want xy
	}{
		{0, xy{0, 0}},
		{60, xy{60, 0}},
		{125, xy{100, 25}},
		{150, xy{100, 50}}, // the end
		{175, xy{100, 25}}, // on the way back
		{300, xy{0, 0}},    // back at the start
		{360, xy{60, 0}},   // second lap
	}
	for _, c := range cases {
		got := pointAt(route, c.d)
		if math.Abs(got.x-c.want.x) > 1e-9 || math.Abs(got.y-c.want.y) > 1e-9 {
			t.Errorf("pointAt(%v) = %v, want %v", c.d, got, c.want)
		}
	}
}

func TestPointAtSkipsRepeatedPoints(t *testing.T) {
	route := []xy{{0, 0}, {0, 0}, {10, 0}}
	if got := pointAt(route, 0); got != (xy{0, 0}) {
		t.Errorf("pointAt(0) = %v, want the start", got)
	}
	if got := pointAt(route, 4); got != (xy{4, 0}) {
		t.Errorf("pointAt(4) = %v, want {4 0}", got)
	}
}

func TestDriveEndsAtTheRouteStart(t *testing.T) {
	route := []xy{{0, 0}, {500, 0}}
	start := time.Date(2027, 1, 1, 8, 0, 0, 0, time.UTC)
	end := start.Add(10 * time.Minute)
	gap := [2]time.Time{start.Add(2 * time.Minute), start.Add(4 * time.Minute)}

	fixes := drive(route, 18, start, end, 10*time.Second, gap)

	if got, want := len(fixes), 61-12; got != want {
		t.Fatalf("got %d fixes, want %d (61 minus the 12 in the gap)", got, want)
	}
	last := fixes[len(fixes)-1]
	if !last.at.Equal(end) || last.p != (xy{0, 0}) {
		t.Errorf("last fix %+v, want the route start at the end time", last)
	}
	// 18 km/h is 5 m/s: 50 m between fixes.
	if d := math.Abs(fixes[1].p.x - fixes[0].p.x); math.Abs(d-50) > 1e-6 {
		t.Errorf("step = %.2f m, want 50", d)
	}
}

func TestToLonLat(t *testing.T) {
	p := toLonLat(xy{0, 1000})
	if math.Abs(p[1]-origin.lat-1000/metresPerDegreeLat) > 1e-12 || p[0] != origin.lon {
		t.Errorf("1 km north: got %v", p)
	}
}

// Every machine with a route must only ever produce real coordinates.
func TestFarmRoutesAreFinite(t *testing.T) {
	for _, m := range machines {
		routes := [][]xy{m.route}
		for _, s := range append(m.yesterday, m.today...) {
			routes = append(routes, s.route)
		}
		for _, r := range routes {
			if r == nil {
				continue
			}
			total := length(r)
			for d := 0.0; d <= 2*total; d += 7 {
				p := pointAt(r, d)
				if math.IsNaN(p.x) || math.IsNaN(p.y) {
					t.Fatalf("%s: NaN at %.0f m", m.name, d)
				}
			}
		}
	}
}

// arriveAndWork must hand over seamlessly: the way from the yard ends
// exactly where, and when, the work starts.
func TestArriveAndWork(t *testing.T) {
	work := []xy{{100, 0}, {100, 1000}}
	sessions := arriveAndWork(xy{0, 0}, work, 18, 30*time.Minute, 29*time.Minute)
	if len(sessions) != 2 {
		t.Fatalf("got %d sessions", len(sessions))
	}
	way, job := sessions[0], sessions[1]
	if way.to != job.from || job.to != 29*time.Minute {
		t.Errorf("times don't line up: %+v %+v", way, job)
	}

	now := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	wayFixes := drive(way.route, way.speedKmh, now.Add(-way.from), now.Add(-way.to), time.Second)
	jobFixes := drive(job.route, job.speedKmh, now.Add(-job.from), now.Add(-job.to), time.Second)

	// One minute of work at 5 m/s starts 300 m up the work route.
	want := xy{100, 300}
	if got := wayFixes[0].p; !near(got, xy{0, 0}) {
		t.Errorf("way starts at %v, want the yard", got)
	}
	if got := wayFixes[len(wayFixes)-1].p; !near(got, want) {
		t.Errorf("way ends at %v, want %v", got, want)
	}
	if got := jobFixes[0].p; !near(got, want) {
		t.Errorf("work starts at %v, want %v", got, want)
	}
}

// No machine may jump: between two fixes of the seeded history, nobody is
// faster than the session says.
func TestFarmHasNoJumps(t *testing.T) {
	now := time.Date(2027, 1, 1, 15, 0, 0, 0, time.UTC)
	yesterday := now.Truncate(24 * time.Hour).Add(-24 * time.Hour)
	for _, m := range machines {
		var prev *fix
		check := func(sess session, start, end time.Time) {
			route := sess.route
			if route == nil {
				route = m.route
			}
			for _, f := range drive(route, sess.speedKmh, start, end, fixStep) {
				if prev != nil {
					dt := f.at.Sub(prev.at).Seconds()
					dist := math.Hypot(f.p.x-prev.p.x, f.p.y-prev.p.y)
					if dt == 0 && dist > 0.01 {
						t.Errorf("%s: two places at %s", m.name, f.at)
					}
					if dt > 0 && dt <= 120 && dist/dt*3.6 > sess.speedKmh*1.01 {
						t.Errorf("%s: %.0f km/h at %s", m.name, dist/dt*3.6, f.at)
					}
				}
				f := f
				prev = &f
			}
		}
		for _, s := range m.yesterday {
			check(s, yesterday.Add(s.from), yesterday.Add(s.to))
		}
		for _, s := range m.today {
			check(s, now.Add(-s.from), now.Add(-s.to))
		}
	}
}

func near(a, b xy) bool { return math.Hypot(a.x-b.x, a.y-b.y) < 0.01 }
