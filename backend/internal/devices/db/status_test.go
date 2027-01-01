package db

import (
	"testing"
	"time"
)

func TestStatusOf(t *testing.T) {
	now := time.Date(2027, 1, 1, 12, 0, 0, 0, time.UTC)
	recent := now.Add(-5 * time.Second)
	old := now.Add(-SignalTimeout - time.Second)

	cases := []struct {
		name     string
		sim      string
		lastSeen *time.Time
		want     string
	}{
		{"running and reporting", SimStatusRunning, &recent, StatusWorking},
		{"running, silent too long", SimStatusRunning, &old, StatusNoSignal},
		{"running, no position yet", SimStatusRunning, nil, StatusWorking},
		{"paused machines are quiet on purpose", SimStatusPaused, &old, StatusPaused},
		{"stopped", SimStatusStopped, &old, StatusStopped},
	}
	for _, c := range cases {
		if got := StatusOf(c.sim, c.lastSeen, now); got != c.want {
			t.Errorf("%s: got %q, want %q", c.name, got, c.want)
		}
	}
}
