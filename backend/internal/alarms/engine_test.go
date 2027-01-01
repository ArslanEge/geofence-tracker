package alarms

import (
	"testing"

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
