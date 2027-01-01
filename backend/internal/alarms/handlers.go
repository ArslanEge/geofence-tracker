package alarms

import (
	"encoding/json"
	"net/http"
	"strconv"

	"geofence-tracker/backend/internal/alarms/db"
	"geofence-tracker/backend/internal/auth"
)

const (
	defaultListLimit = 50
	maxListLimit     = 200
)

// Handler serves the alarm list. Alarms are created by Evaluate, never
// through the API.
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

// List handles GET /alarms?limit=N: the user's most recent alarms, newest
// first. limit defaults to 50 and is capped at 200.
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

	alarms, err := h.queries.ListAlarmsByUser(r.Context(), userID, limit)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list alarms")
		return
	}
	writeJSON(w, http.StatusOK, alarms)
}
