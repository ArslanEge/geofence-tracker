// Package activity keeps a log of what each user did: added or deleted a
// machine, drew a field, changed a rule, started a simulation, reviewed an
// alert. Handlers record an entry after the change succeeded.
package activity

import (
	"context"
	"encoding/json"
	"log"
	"net/http"
	"strconv"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/activity/db"
	"geofence-tracker/backend/internal/auth"
)

// Actions recorded in activity_log.action.
const (
	MachineAdded      = "machine_added"
	MachineUpdated    = "machine_updated"
	MachineDeleted    = "machine_deleted"
	RouteSet          = "route_set"
	SimulationStarted = "simulation_started"
	SimulationPaused  = "simulation_paused"
	SimulationStopped = "simulation_stopped"
	FieldAdded        = "field_added"
	FieldDeleted      = "field_deleted"
	FieldRulesChanged = "field_rules_changed"
	AlertReviewed     = "alert_reviewed"
	AlertsReviewed    = "alerts_reviewed"
)

// Subject types.
const (
	SubjectMachine = "machine"
	SubjectField   = "field"
	SubjectAlert   = "alert"
)

// Entry is what a handler records.
type Entry struct {
	Action      string
	SubjectType string
	SubjectID   *uuid.UUID
	SubjectName string
	Detail      string
}

// Recorder records entries. Handlers depend on this interface so tests can
// pass a fake.
type Recorder interface {
	Record(ctx context.Context, userID uuid.UUID, e Entry)
}

// Log stores entries in Postgres.
type Log struct {
	queries *db.Queries
}

func NewLog(queries *db.Queries) *Log {
	return &Log{queries: queries}
}

// Record stores e. The change it describes already happened, so a failure
// here is only logged: it must not turn a successful request into an error.
func (l *Log) Record(ctx context.Context, userID uuid.UUID, e Entry) {
	err := l.queries.InsertActivity(ctx, db.InsertActivityParams{
		UserID:      userID,
		Action:      e.Action,
		SubjectType: e.SubjectType,
		SubjectID:   e.SubjectID,
		SubjectName: e.SubjectName,
		Detail:      e.Detail,
	})
	if err != nil {
		log.Printf("activity: could not record %s: %v", e.Action, err)
	}
}

const (
	defaultListLimit = 50
	maxListLimit     = 200
)

// Handler serves the activity log.
type Handler struct {
	queries *db.Queries
}

func NewHandler(queries *db.Queries) *Handler {
	return &Handler{queries: queries}
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

// List handles GET /activity?limit=N&before=<RFC 3339 time>: the user's
// newest entries first. Pass the oldest occurred_at as "before" to load
// the next page.
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	limit := defaultListLimit
	if raw := r.URL.Query().Get("limit"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 1 {
			writeError(w, http.StatusBadRequest, "limit must be a positive number")
			return
		}
		limit = min(n, maxListLimit)
	}

	var before *time.Time
	if raw := r.URL.Query().Get("before"); raw != "" {
		t, err := time.Parse(time.RFC3339Nano, raw)
		if err != nil {
			writeError(w, http.StatusBadRequest, `"before" must be an RFC 3339 time`)
			return
		}
		before = &t
	}

	entries, err := h.queries.ListActivity(r.Context(), userID, before, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not load the activity log")
		return
	}
	writeJSON(w, http.StatusOK, entries)
}
