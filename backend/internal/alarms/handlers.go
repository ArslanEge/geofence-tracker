package alarms

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/alarms/db"
	"geofence-tracker/backend/internal/auth"
)

const (
	defaultListLimit = 50
	maxListLimit     = 200
)

// Handler serves the alarm list. Alarms are created by Evaluate and
// WatchSignal, never through the API.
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

// parseListParams reads the optional filters of GET /alarms.
func parseListParams(r *http.Request, userID uuid.UUID) (db.ListAlarmsParams, error) {
	q := r.URL.Query()
	p := db.ListAlarmsParams{UserID: userID, Limit: defaultListLimit}

	if raw := q.Get("limit"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 1 {
			return p, errors.New("limit must be a positive number")
		}
		p.Limit = min(n, maxListLimit)
	}
	if raw := q.Get("kind"); raw != "" {
		if !slices.Contains(db.Kinds, raw) {
			return p, errors.New(`kind must be one of "enter", "exit", "speed", "max_stay", "no_signal"`)
		}
		p.Kind = &raw
	}
	if raw := q.Get("device_id"); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			return p, errors.New("invalid device_id")
		}
		p.DeviceID = &id
	}
	if raw := q.Get("geofence_id"); raw != "" {
		id, err := uuid.Parse(raw)
		if err != nil {
			return p, errors.New("invalid geofence_id")
		}
		p.GeofenceID = &id
	}
	return p, nil
}

// List handles GET /alarms: the user's most recent alarms, newest first.
// Optional filters: kind, device_id, geofence_id,
// limit (default 50, at most 200).
func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	params, err := parseListParams(r, userID)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	alarms, err := h.queries.ListAlarms(r.Context(), params)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list alarms")
		return
	}
	writeJSON(w, http.StatusOK, alarms)
}
