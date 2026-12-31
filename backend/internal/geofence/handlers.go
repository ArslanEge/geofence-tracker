package geofence

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/geofence/db"
)

// Handler wires HTTP endpoints to geofence storage. Every endpoint is scoped
// to the authenticated user, read from the request context by
// auth.UserIDFromContext.
type Handler struct {
	queries *db.Queries
}

func NewHandler(queries *db.Queries) *Handler {
	return &Handler{queries: queries}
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

	if err := h.queries.DeleteGeofence(r.Context(), id, userID); err != nil {
		writeError(w, http.StatusNotFound, "geofence not found")
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
