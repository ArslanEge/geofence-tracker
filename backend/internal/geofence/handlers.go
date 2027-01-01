package geofence

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/activity"
	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/geofence/db"
)

// Handler wires HTTP endpoints to geofence storage. Every endpoint is scoped
// to the authenticated user, read from the request context by
// auth.UserIDFromContext.
type Handler struct {
	queries  *db.Queries
	activity activity.Recorder
}

func NewHandler(queries *db.Queries, recorder activity.Recorder) *Handler {
	return &Handler{queries: queries, activity: recorder}
}

// record adds an entry about field g to the user's activity log.
func (h *Handler) record(r *http.Request, action string, g db.Geofence, detail string) {
	h.activity.Record(r.Context(), g.UserID, activity.Entry{
		Action:      action,
		SubjectType: activity.SubjectField,
		SubjectID:   &g.ID,
		SubjectName: g.Name,
		Detail:      detail,
	})
}

// createRequest's Area is the raw GeoJSON polygon Terra Draw produces on the
// frontend, e.g. {"type":"Polygon","coordinates":[[[lng,lat], ...]]}.
type createRequest struct {
	Name string          `json:"name"`
	Area json.RawMessage `json:"area"`
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	var req createRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" || len(req.Area) == 0 {
		writeError(w, http.StatusBadRequest, "name and area (GeoJSON polygon) are required")
		return
	}

	geofence, err := h.queries.CreateGeofence(r.Context(), userID, req.Name, string(req.Area))
	if err != nil {
		writeError(w, http.StatusBadRequest, "could not create geofence, check the area is a valid GeoJSON polygon")
		return
	}

	h.record(r, activity.FieldAdded, geofence, "")
	writeJSON(w, http.StatusCreated, geofence)
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	geofences, err := h.queries.ListGeofencesByUser(r.Context(), userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list geofences")
		return
	}

	writeJSON(w, http.StatusOK, geofences)
}

func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid geofence id")
		return
	}

	geofence, err := h.queries.GetGeofence(r.Context(), id, userID)
	if err != nil {
		writeError(w, http.StatusNotFound, "geofence not found")
		return
	}

	writeJSON(w, http.StatusOK, geofence)
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid geofence id")
		return
	}

	// Read first, so the activity log can name what was deleted.
	geofence, err := h.queries.GetGeofence(r.Context(), id, userID)
	if err != nil {
		writeError(w, http.StatusNotFound, "geofence not found")
		return
	}
	if err := h.queries.DeleteGeofence(r.Context(), id, userID); err != nil {
		writeError(w, http.StatusNotFound, "geofence not found")
		return
	}

	h.record(r, activity.FieldDeleted, geofence, "")
	w.WriteHeader(http.StatusNoContent)
}

// rulesRequest is the body of PUT /geofences/{id}/rules. null (or leaving a
// field out) turns that rule off.
type rulesRequest struct {
	SpeedLimitKmh  *float64 `json:"speed_limit_kmh"`
	MaxStayMinutes *int32   `json:"max_stay_minutes"`
}

const (
	maxSpeedLimitKmh  = 300
	maxStayLimitHours = 7 * 24
)

func (req rulesRequest) validate() error {
	if req.SpeedLimitKmh != nil && (*req.SpeedLimitKmh <= 0 || *req.SpeedLimitKmh > maxSpeedLimitKmh) {
		return fmt.Errorf("speed_limit_kmh must be between 0 and %d", maxSpeedLimitKmh)
	}
	if req.MaxStayMinutes != nil && (*req.MaxStayMinutes <= 0 || *req.MaxStayMinutes > maxStayLimitHours*60) {
		return fmt.Errorf("max_stay_minutes must be between 1 and %d", maxStayLimitHours*60)
	}
	return nil
}

// describe is how the rules read in the activity log.
func (req rulesRequest) describe() string {
	var parts []string
	if req.SpeedLimitKmh != nil {
		parts = append(parts, fmt.Sprintf("speed limit %g km/h", *req.SpeedLimitKmh))
	}
	if req.MaxStayMinutes != nil {
		parts = append(parts, fmt.Sprintf("max stay %d min", *req.MaxStayMinutes))
	}
	if len(parts) == 0 {
		return "no rules"
	}
	return strings.Join(parts, ", ")
}

// SetRules handles PUT /geofences/{id}/rules. New rules apply to the next
// position of every machine, including machines already inside.
func (h *Handler) SetRules(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid geofence id")
		return
	}

	var req rulesRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if err := req.validate(); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	geofence, err := h.queries.SetGeofenceRules(r.Context(), id, userID, req.SpeedLimitKmh, req.MaxStayMinutes)
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "geofence not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not save the rules")
		return
	}

	h.record(r, activity.FieldRulesChanged, geofence, req.describe())
	writeJSON(w, http.StatusOK, geofence)
}
