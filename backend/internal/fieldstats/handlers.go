package fieldstats

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/fieldstats/db"
	"geofence-tracker/backend/internal/timerange"
)

// Handler serves field statistics. Every endpoint takes ?since=&until=
// (see internal/timerange); without them it covers today (UTC).
type Handler struct {
	queries *db.Queries
	now     func() time.Time
}

func NewHandler(queries *db.Queries) *Handler {
	return &Handler{queries: queries, now: time.Now}
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

// request reads the user and the time range; on failure it has already
// written the error response.
func (h *Handler) request(w http.ResponseWriter, r *http.Request) (uuid.UUID, timerange.Range, bool) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return uuid.Nil, timerange.Range{}, false
	}
	rng, err := timerange.Parse(r, h.now())
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return uuid.Nil, timerange.Range{}, false
	}
	return userID, rng, true
}

// field reads the {id} of a field the user owns.
func (h *Handler) field(w http.ResponseWriter, r *http.Request, userID uuid.UUID) (uuid.UUID, bool) {
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid geofence id")
		return uuid.Nil, false
	}
	owned, err := h.queries.GeofenceExists(r.Context(), id, userID)
	if err != nil {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not load geofence")
		return uuid.Nil, false
	}
	if !owned {
		writeError(w, http.StatusNotFound, "geofence not found")
		return uuid.Nil, false
	}
	return id, true
}

type coverageResponse struct {
	timerange.Range
	Fields []db.Coverage `json:"fields"`
}

// AllCoverage handles GET /geofences/coverage: hectares worked per field.
func (h *Handler) AllCoverage(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	fields, err := h.queries.FieldCoverage(r.Context(), db.FieldCoverageParams{
		UserID: userID, Since: rng.Since, Until: rng.Until,
	})
	if err != nil {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not work out the coverage")
		return
	}
	writeJSON(w, http.StatusOK, coverageResponse{Range: rng, Fields: fields})
}

type fieldCoverageResponse struct {
	timerange.Range
	db.Coverage
}

// Coverage handles GET /geofences/{id}/coverage: hectares worked in one
// field, with the worked area as GeoJSON for the map.
func (h *Handler) Coverage(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	id, ok := h.field(w, r, userID)
	if !ok {
		return
	}
	fields, err := h.queries.FieldCoverage(r.Context(), db.FieldCoverageParams{
		UserID: userID, Since: rng.Since, Until: rng.Until, GeofenceID: &id, WithArea: true,
	})
	if err != nil || len(fields) != 1 {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not work out the coverage")
		return
	}
	writeJSON(w, http.StatusOK, fieldCoverageResponse{Range: rng, Coverage: fields[0]})
}

type machineCoverageResponse struct {
	timerange.Range
	db.MachineCoverage
}

// MachineCoverage handles GET /devices/{id}/coverage: the field ground one
// machine worked, in hectares and as GeoJSON for its map.
func (h *Handler) MachineCoverage(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid device id")
		return
	}
	c, err := h.queries.MachineCoverage(r.Context(), userID, id, rng.Since, rng.Until)
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}
	if err != nil {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not work out the coverage")
		return
	}
	writeJSON(w, http.StatusOK, machineCoverageResponse{Range: rng, MachineCoverage: c})
}

type activityResponse struct {
	timerange.Range
	Visits   []db.Visit    `json:"visits"`
	Machines []MachineTime `json:"machines"`
	Hourly   []HourSlot    `json:"hourly"`
}

// Activity handles GET /geofences/{id}/activity: every visit to the field
// in the range, the time each machine spent in it, and how busy it was
// hour by hour.
func (h *Handler) Activity(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	id, ok := h.field(w, r, userID)
	if !ok {
		return
	}
	visits, err := h.queries.ListVisits(r.Context(), userID, rng.Since, rng.Until, &id)
	if err != nil {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not load the visits")
		return
	}
	machines, hourly := Summarize(visits, rng.Since, rng.Until, h.now())
	writeJSON(w, http.StatusOK, activityResponse{Range: rng, Visits: visits, Machines: machines, Hourly: hourly})
}

type timelineResponse struct {
	timerange.Range
	Lanes []Lane `json:"lanes"`
}

// Timeline handles GET /timeline: which machine was in which field when.
func (h *Handler) Timeline(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	visits, err := h.queries.ListVisits(r.Context(), userID, rng.Since, rng.Until, nil)
	if err != nil {
		log.Printf("fieldstats: %s %s: %v", r.Method, r.URL.Path, err)
		writeError(w, http.StatusInternalServerError, "could not load the visits")
		return
	}
	writeJSON(w, http.StatusOK, timelineResponse{Range: rng, Lanes: Timeline(visits)})
}
