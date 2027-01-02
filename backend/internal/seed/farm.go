package seed

import "time"

// The demo farm: five fields around a yard and seven machines that
// between them show working, paused and stopped machines and every kind of
// alert. "No signal" is a live state: it shows when a running machine
// stops reporting, e.g. when the simulator is stopped.
//
//	Machine      Kind       Now        What its history shows
//	Tractor 1    tractor    working    yesterday over North field's speed limit
//	Harvester 2  harvester  working    slow work in the orchard
//	Sprayer 3    sprayer    paused     spraying South field, paused in it
//	Seeder 4     seeder     stopped    seeding yesterday, parked in the yard
//	Drone 5      drone      working    flights over three fields, one signal loss
//	Mower 6      mower      stopped    over River meadow's stay limit, went silent, stopped
//	Tractor 7    tractor    stopped    brand new: no route, never reported
//
// The fields' rules make the live simulation (30 km/h) break the speed
// limits of North field and the orchard, so new alerts keep arriving.

type field struct {
	name           string
	corners        []xy
	speedLimitKmh  *float64
	maxStayMinutes *int32
}

func kmh(v float64) *float64 { return &v }
func minutes(v int32) *int32 { return &v }

var fields = []field{
	{name: "Yard", corners: []xy{{-60, -45}, {60, -45}, {60, 45}, {-60, 45}}},
	{
		name:           "North field",
		corners:        []xy{{100, 150}, {700, 180}, {720, 600}, {120, 560}},
		speedLimitKmh:  kmh(15),
		maxStayMinutes: minutes(120),
	},
	{name: "South field", corners: []xy{{80, -500}, {650, -480}, {620, -120}, {60, -150}}},
	{name: "Orchard", corners: []xy{{-600, 100}, {-250, 110}, {-240, 420}, {-610, 400}}, speedLimitKmh: kmh(10)},
	{name: "River meadow", corners: []xy{{-650, -420}, {-150, -380}, {-160, -250}, {-660, -290}}, maxStayMinutes: minutes(30)},
}

// session is a stretch of driving in the machine's history.
type session struct {
	// Start and end, as offsets from the start of yesterday (UTC) or back
	// from now; see machine.
	from, to time.Duration
	speedKmh float64
	// route overrides the machine's route for this session.
	route []xy
	// gaps are stretches, relative to the session start, in which the
	// tracker sent nothing.
	gaps [][2]time.Duration
}

type machine struct {
	name          string
	kind          string
	workingWidthM float64
	// simSpeedKmh is how fast the live simulation drives it; the history
	// below uses its own speeds.
	simSpeedKmh float64
	// route is the machine's stored route. A session drives it laid out
	// backwards from the session's end, so every session ends on the
	// route's first point (see drive).
	route []xy
	// The state the machine is left in: running, paused or stopped.
	state string
	// wentSilent: its tracker stopped reporting at the end of today's last
	// session, which raised a no-signal alert, and it was stopped after
	// that. The live "No signal" status itself only shows when a running
	// machine really stops reporting.
	wentSilent bool
	// yesterday's sessions are offsets from yesterday 00:00 UTC; today's
	// are offsets back from now.
	yesterday []session
	today     []session
}

// serpentine drives back and forth across a field in rows, the way a
// tractor works it, starting at the given entry point.
func serpentine(entry xy, x0, x1, yFrom, yTo, rowGap float64) []xy {
	route := []xy{entry}
	left := true
	for y := yFrom; (rowGap > 0 && y <= yTo) || (rowGap < 0 && y >= yTo); y += rowGap {
		if left {
			route = append(route, xy{x0, y}, xy{x1, y})
		} else {
			route = append(route, xy{x1, y}, xy{x0, y})
		}
		left = !left
	}
	return route
}

// fromYard prefixes a field route with the way there from the yard.
func fromYard(way []xy, work []xy) []xy {
	return append(append([]xy{}, way...), work...)
}

// arriveAndWork is a morning in the field: drive from the yard to the
// field at speedKmh, arriving at from (an offset back from now), then work
// the field until to. Sessions run backwards along their route (see
// drive), so the work ends on work[0] and starts wherever that many metres
// along the work route is; that is where the way from the yard leads.
func arriveAndWork(yard xy, work []xy, speedKmh float64, from, to time.Duration) []session {
	mps := speedKmh / 3.6
	start := pointAt(work, mps*(from-to).Seconds())
	way := []xy{start, yard} // driven backwards: yard -> start
	travel := time.Duration(length(way) / mps * float64(time.Second))
	return []session{
		{from: from + travel, to: from, speedKmh: speedKmh, route: way},
		{from: from, to: to, speedKmh: speedKmh, route: work},
	}
}

const hour = time.Hour

var (
	sprayerWork = serpentine(xy{360, -300}, 110, 600, -170, -460, -50)
	mowerWork   = serpentine(xy{-210, -335}, -210, -600, -370, -300, 35)
)

var machines = []machine{
	{
		name: "Tractor 1", kind: "tractor", workingWidthM: 6, simSpeedKmh: 12, state: "running",
		route:     fromYard([]xy{{20, 20}, {110, 190}}, serpentine(xy{140, 200}, 140, 680, 210, 520, 45)),
		yesterday: []session{{from: 7*hour + 30*time.Minute, to: 9*hour + 30*time.Minute, speedKmh: 16}},
		today:     []session{{from: 100 * time.Minute, to: 0, speedKmh: 12}},
	},
	{
		name: "Harvester 2", kind: "harvester", workingWidthM: 9, simSpeedKmh: 8, state: "running",
		route:     fromYard([]xy{{-20, 30}, {-240, 120}}, serpentine(xy{-270, 140}, -270, -580, 150, 380, 40)),
		yesterday: []session{{from: 9 * hour, to: 11 * hour, speedKmh: 8}},
		today:     []session{{from: 70 * time.Minute, to: 0, speedKmh: 8}},
	},
	{
		// Stored route starts in South field: the simulator holds a paused
		// machine on its route's first point, where its history stops.
		name: "Sprayer 3", kind: "sprayer", workingWidthM: 24, simSpeedKmh: 12, state: "paused",
		route: sprayerWork,
		yesterday: []session{{
			from: 10 * hour, to: 12 * hour, speedKmh: 12,
			route: fromYard([]xy{{30, -30}, {200, -160}}, sprayerWork),
		}},
		today: arriveAndWork(xy{30, -30}, sprayerWork, 12, 90*time.Minute, 40*time.Minute),
	},
	{
		name: "Seeder 4", kind: "seeder", workingWidthM: 4, simSpeedKmh: 9, state: "stopped",
		route:     fromYard([]xy{{10, -20}, {100, -140}}, serpentine(xy{110, -180}, 110, 590, -200, -440, -40)),
		yesterday: []session{{from: 13 * hour, to: 15 * hour, speedKmh: 9}},
	},
	{
		name: "Drone 5", kind: "drone", workingWidthM: 20, simSpeedKmh: 35, state: "running",
		route: []xy{{0, 0}, {-400, -330}, {-420, 250}, {400, 380}, {600, 250}},
		yesterday: []session{{
			from: 14 * hour, to: 14*hour + 30*time.Minute, speedKmh: 35,
			gaps: [][2]time.Duration{{12 * time.Minute, 16 * time.Minute}},
		}},
		today: []session{{from: 20 * time.Minute, to: 0, speedKmh: 35}},
	},
	{
		// Mows River meadow from the yard yesterday; today it stays in the
		// meadow long enough to break the 30 minute rule, then its tracker
		// goes silent and it is stopped.
		name: "Mower 6", kind: "mower", workingWidthM: 3, simSpeedKmh: 9, state: "stopped", wentSilent: true,
		route: mowerWork,
		yesterday: []session{{
			from: 15 * hour, to: 16 * hour, speedKmh: 9,
			route: fromYard([]xy{{-40, -30}, {-200, -330}}, mowerWork),
		}},
		today: arriveAndWork(xy{-40, -30}, mowerWork, 9, 80*time.Minute, 25*time.Minute),
	},
	{name: "Tractor 7", kind: "tractor", workingWidthM: 6, simSpeedKmh: 12, state: "stopped"},
}

// fixStep is the time between two synthetic positions. The simulator
// reports every second; history every 10 s keeps seeding quick.
const fixStep = 10 * time.Second
