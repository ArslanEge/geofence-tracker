package alarms

import (
	"testing"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/alarms/db"
)

func ids(refs []db.GeofenceRef) map[uuid.UUID]bool {
	m := map[uuid.UUID]bool{}
	for _, r := range refs {
		m[r.ID] = true
	}
	return m
}

func TestDiff(t *testing.T) {
	fieldA := db.GeofenceRef{ID: uuid.New(), Name: "Field A"}
	fieldB := db.GeofenceRef{ID: uuid.New(), Name: "Field B"}
	barn := db.GeofenceRef{ID: uuid.New(), Name: "Barn"}

	cases := []struct {
		name            string
		before, now     []db.GeofenceRef
		entered, exited []db.GeofenceRef
	}{
		{"outside everywhere, stays outside", nil, nil, nil, nil},
		{"drives into Field A", nil, []db.GeofenceRef{fieldA}, []db.GeofenceRef{fieldA}, nil},
		{"stays inside Field A: no alarm", []db.GeofenceRef{fieldA}, []db.GeofenceRef{fieldA}, nil, nil},
		{"leaves Field A", []db.GeofenceRef{fieldA}, nil, nil, []db.GeofenceRef{fieldA}},
		{
			"moves from Field A into overlapping Field B and the Barn",
			[]db.GeofenceRef{fieldA, fieldB},
			[]db.GeofenceRef{fieldB, barn},
			[]db.GeofenceRef{barn},
			[]db.GeofenceRef{fieldA},
		},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			entered, exited := diff(c.before, c.now)

			if len(entered) != len(c.entered) || len(exited) != len(c.exited) {
				t.Fatalf("entered=%v exited=%v, want entered=%v exited=%v", entered, exited, c.entered, c.exited)
			}
			wantEntered, wantExited := ids(c.entered), ids(c.exited)
			for _, g := range entered {
				if !wantEntered[g.ID] {
					t.Errorf("unexpected enter for %s", g.Name)
				}
			}
			for _, g := range exited {
				if !wantExited[g.ID] {
					t.Errorf("unexpected exit for %s", g.Name)
				}
			}
		})
	}
}

func ptrF(v float64) *float64 { return &v }
func ptrI(v int32) *int32     { return &v }

func TestCheckRules(t *testing.T) {
	entered := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	field := db.GeofenceRef{ID: uuid.New(), Name: "North field", SpeedLimitKmh: ptrF(20), MaxStayMinutes: ptrI(30)}
	visit := db.OpenVisit{VisitID: 1, Geofence: field, EnteredAt: entered}

	cases := []struct {
		name  string
		visit db.OpenVisit
		speed *float64
		at    time.Time
		want  []string
	}{
		{"within every rule", visit, ptrF(18), entered.Add(10 * time.Minute), nil},
		{"too fast", visit, ptrF(25), entered.Add(10 * time.Minute), []string{db.KindSpeed}},
		{"speed unknown is never too fast", visit, nil, entered.Add(time.Minute), nil},
		{"stayed too long", visit, ptrF(10), entered.Add(31 * time.Minute), []string{db.KindMaxStay}},
		{"both at once", visit, ptrF(40), entered.Add(45 * time.Minute), []string{db.KindSpeed, db.KindMaxStay}},
		{
			"each rule fires once per visit",
			db.OpenVisit{VisitID: 1, Geofence: field, EnteredAt: entered, SpeedAlerted: true, MaxStayAlerted: true},
			ptrF(40), entered.Add(45 * time.Minute), nil,
		},
		{
			"a field without rules never breaks one",
			db.OpenVisit{VisitID: 2, Geofence: db.GeofenceRef{ID: uuid.New(), Name: "Orchard"}, EnteredAt: entered},
			ptrF(90), entered.Add(10 * time.Hour), nil,
		},
	}

	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := checkRules(c.visit, Position{SpeedKmh: c.speed, At: c.at})
			if len(got) != len(c.want) {
				t.Fatalf("got %v, want kinds %v", got, c.want)
			}
			for i, b := range got {
				if b.kind != c.want[i] {
					t.Errorf("breach %d: got %s, want %s", i, b.kind, c.want[i])
				}
			}
		})
	}
}

func TestAfterSilence(t *testing.T) {
	at := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	ago := func(d time.Duration) *time.Time { t := at.Add(-d); return &t }

	cases := []struct {
		name   string
		prevAt *time.Time
		want   bool
	}{
		{"first report ever", nil, false},
		{"one second after the last report", ago(time.Second), false},
		{"exactly at the limit", ago(MaxSilence), false},
		{"just over the limit", ago(MaxSilence + time.Second), true},
		{"back the next morning", ago(14 * time.Hour), true},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := afterSilence(Position{At: at, PrevAt: c.prevAt}); got != c.want {
				t.Errorf("afterSilence = %v, want %v", got, c.want)
			}
		})
	}
}
