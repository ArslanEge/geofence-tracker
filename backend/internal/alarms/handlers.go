package alarms

import (
	"encoding/json"
	"errors"
	"net/http"
	"slices"
	"strconv"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/activity"
	"geofence-tracker/backend/internal/alarms/db"
	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/realtime"
)

const (
	defaultListLimit = 50
	maxListLimit     = 200
)

// Handler serves the alarm list and reviewing. Alarms are created by
// Evaluate and WatchSignal, never through the API.
type Handler struct {
	queries  *db.Queries
	notifier Notifier
	activity activity.Recorder
}

func NewHandler(queries *db.Queries, notifier Notifier, recorder activity.Recorder) *Handler {
	return &Handler{queries: queries, notifier: notifier, activity: recorder}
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
	if raw := q.Get("reviewed"); raw != "" {
		b, err := strconv.ParseBool(raw)
		if err != nil {
			return p, errors.New(`reviewed must be "true" or "false"`)
		}
		p.Reviewed = &b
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
// Optional filters: kind, reviewed (true/false), device_id, geofence_id,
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

// ReviewedData is the payload of an "alarms_reviewed" event: the alarms
// that were just marked as reviewed.
type ReviewedData struct {
	IDs        []uuid.UUID `json:"ids"`
	ReviewedAt time.Time   `json:"reviewed_at"`
}

// Review handles POST /alarms/{id}/review.
func (h *Handler) Review(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}
	id, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid alarm id")
		return
	}

	alarm, err := h.queries.ReviewAlarm(r.Context(), id, userID, time.Now().UTC())
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "alarm not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not review the alarm")
		return
	}

	h.activity.Record(r.Context(), userID, activity.Entry{
		Action:      activity.AlertReviewed,
		SubjectType: activity.SubjectAlert,
		SubjectID:   &alarm.ID,
		SubjectName: alarm.DeviceName,
		Detail:      alarm.Kind,
	})
	h.notifier.Send(userID, realtime.Event{
		Type: realtime.EventAlarmsReviewed,
		Data: ReviewedData{IDs: []uuid.UUID{alarm.ID}, ReviewedAt: *alarm.ReviewedAt},
	})
	writeJSON(w, http.StatusOK, alarm)
}

// ReviewAll handles POST /alarms/review: marks every unreviewed alarm of
// the user as reviewed and returns how many that was.
func (h *Handler) ReviewAll(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	at := time.Now().UTC()
	ids, err := h.queries.ReviewAllAlarms(r.Context(), userID, at)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not review the alarms")
		return
	}

	if len(ids) > 0 {
		h.activity.Record(r.Context(), userID, activity.Entry{
			Action:      activity.AlertsReviewed,
			SubjectType: activity.SubjectAlert,
			Detail:      strconv.Itoa(len(ids)),
		})
		h.notifier.Send(userID, realtime.Event{
			Type: realtime.EventAlarmsReviewed,
			Data: ReviewedData{IDs: ids, ReviewedAt: at},
		})
	}
	writeJSON(w, http.StatusOK, map[string]int{"reviewed": len(ids)})
}
