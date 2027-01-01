// Package fieldstats answers questions about fields over a time range:
// how much of each field was worked, which machines were in it and for how
// long, how busy it was hour by hour, and who was where (the timeline).
// Stays in fields come from geofence_visits, which the alarm engine keeps.
package fieldstats

import (
	"sort"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/fieldstats/db"
)

// MachineTime is how long one machine spent in a field.
type MachineTime struct {
	DeviceID      uuid.UUID `json:"device_id"`
	DeviceName    string    `json:"device_name"`
	Visits        int       `json:"visits"`
	TimeInsideSec float64   `json:"time_inside_s"`
}

// HourSlot is how busy a field was in one hour: the minutes machines spent
// in it, added up over all machines (two machines for a full hour = 120).
type HourSlot struct {
	Start          time.Time `json:"start"`
	MachineMinutes float64   `json:"machine_minutes"`
}

// clip returns the part of a visit inside [since, until). An open visit
// lasts until now.
func clip(v db.Visit, since, until, now time.Time) (from, to time.Time) {
	from, to = v.EnteredAt, now
	if v.ExitedAt != nil {
		to = *v.ExitedAt
	}
	if from.Before(since) {
		from = since
	}
	if to.After(until) {
		to = until
	}
	return from, to
}

// Summarize adds up visits per machine and per hour. The hours start at
// since, so a "since" at the user's local midnight gives local hours.
func Summarize(visits []db.Visit, since, until, now time.Time) ([]MachineTime, []HourSlot) {
	byMachine := map[uuid.UUID]*MachineTime{}
	var machines []*MachineTime

	hours := int(until.Sub(since).Hours())
	if until.Sub(since) > time.Duration(hours)*time.Hour {
		hours++
	}
	slots := make([]HourSlot, hours)
	for i := range slots {
		slots[i].Start = since.Add(time.Duration(i) * time.Hour)
	}

	for _, v := range visits {
		from, to := clip(v, since, until, now)
		if !to.After(from) {
			continue
		}

		m := byMachine[v.DeviceID]
		if m == nil {
			m = &MachineTime{DeviceID: v.DeviceID, DeviceName: v.DeviceName}
			byMachine[v.DeviceID] = m
			machines = append(machines, m)
		}
		m.Visits++
		m.TimeInsideSec += to.Sub(from).Seconds()

		for i := range slots {
			slotEnd := slots[i].Start.Add(time.Hour)
			start, end := maxTime(from, slots[i].Start), minTime(to, slotEnd)
			if end.After(start) {
				slots[i].MachineMinutes += end.Sub(start).Minutes()
			}
		}
	}

	out := make([]MachineTime, len(machines))
	for i, m := range machines {
		out[i] = *m
	}
	sort.Slice(out, func(i, j int) bool { return out[i].TimeInsideSec > out[j].TimeInsideSec })
	return out, slots
}

// Lane is one machine's row on the timeline.
type Lane struct {
	DeviceID   uuid.UUID  `json:"device_id"`
	DeviceName string     `json:"device_name"`
	Visits     []db.Visit `json:"visits"`
}

// Timeline groups visits by machine, in order of their first visit.
func Timeline(visits []db.Visit) []Lane {
	index := map[uuid.UUID]int{}
	lanes := []Lane{}
	for _, v := range visits {
		i, ok := index[v.DeviceID]
		if !ok {
			i = len(lanes)
			index[v.DeviceID] = i
			lanes = append(lanes, Lane{DeviceID: v.DeviceID, DeviceName: v.DeviceName, Visits: []db.Visit{}})
		}
		lanes[i].Visits = append(lanes[i].Visits, v)
	}
	return lanes
}

func maxTime(a, b time.Time) time.Time {
	if a.After(b) {
		return a
	}
	return b
}

func minTime(a, b time.Time) time.Time {
	if a.Before(b) {
		return a
	}
	return b
}
