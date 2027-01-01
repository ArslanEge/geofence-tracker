package db

import "time"

// Machine statuses shown in the UI. Unlike sim_status they are not stored:
// "no_signal" depends on how long ago the machine last reported.
const (
	StatusWorking  = "working"
	StatusPaused   = "paused"
	StatusStopped  = "stopped"
	StatusNoSignal = "no_signal"
)

// SignalTimeout is how long a running machine may stay silent before it
// counts as having no signal. The simulator reports every second.
const SignalTimeout = 30 * time.Second

// StatusOf works out a machine's status at time now.
func StatusOf(simStatus string, lastSeenAt *time.Time, now time.Time) string {
	switch simStatus {
	case SimStatusRunning:
		if lastSeenAt != nil && now.Sub(*lastSeenAt) > SignalTimeout {
			return StatusNoSignal
		}
		return StatusWorking
	case SimStatusPaused:
		return StatusPaused
	default:
		return StatusStopped
	}
}
