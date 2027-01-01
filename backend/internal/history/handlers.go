// Package history stores every reported position and serves a device's
// past track.
package history

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/history/db"
)

const (
	// defaultRange is used when the request has no "from".
	defaultRange = time.Hour
	// maxRange keeps a single request from scanning months of data.
	maxRange = 7 * 24 * time.Hour
	// maxPoints is roughly how many points a track is thinned down to.
	maxPoints = 2000
)

type Handler struct {
	queries *db.Queries
}

func NewHandler(queries *db.Queries) *Handler {
	return &Handler{queries: queries}
}

type trackResponse struct {
	DeviceID uuid.UUID  `json:"device_id"`
	From     time.Time  `json:"from"`
	To       time.Time  `json:"to"`
	Points   []db.Point `json:"points"`
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

// Get handles GET /devices/{id}/history?from=...&to=... (RFC 3339 times).
// "to" defaults to now and "from" to one hour before "to".
func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	deviceID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid device id")
		return
	}

	from, to, err := parseRange(r)
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	owned, err := h.queries.DeviceBelongsToUser(r.Context(), deviceID, userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not load device")
		return
	}
	if !owned {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}

	points, err := h.queries.ListPositions(r.Context(), deviceID, from, to, maxPoints)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not load history")
		return
	}

	writeJSON(w, http.StatusOK, trackResponse{DeviceID: deviceID, From: from, To: to, Points: points})
}

type rangeError string

func (e rangeError) Error() string { return string(e) }

func parseRange(r *http.Request) (from, to time.Time, err error) {
	to = time.Now().UTC()
	if raw := r.URL.Query().Get("to"); raw != "" {
		if to, err = time.Parse(time.RFC3339, raw); err != nil {
			return from, to, rangeError(`"to" must be an RFC 3339 time, e.g. 2026-12-31T14:00:00Z`)
		}
	}

	from = to.Add(-defaultRange)
	if raw := r.URL.Query().Get("from"); raw != "" {
		if from, err = time.Parse(time.RFC3339, raw); err != nil {
			return from, to, rangeError(`"from" must be an RFC 3339 time, e.g. 2026-12-31T13:00:00Z`)
		}
	}

	if !from.Before(to) {
		return from, to, rangeError(`"from" must be before "to"`)
	}
	if to.Sub(from) > maxRange {
		return from, to, rangeError("the time range can be at most 7 days")
	}
	return from, to, nil
}
