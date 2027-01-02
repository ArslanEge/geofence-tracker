package devices

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"slices"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/activity"
	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/realtime"
)

// Notifier pushes an event to one user's browsers. *realtime.Hub
// implements it. It keeps every open tab in sync, e.g. a device started in
// one tab shows as running in the others.
type Notifier interface {
	Send(userID uuid.UUID, ev realtime.Event)
}

// Handler wires HTTP endpoints to device storage. Every endpoint is scoped
// to the authenticated user, read from the request context by
// auth.UserIDFromContext.
type Handler struct {
	queries  *db.Queries
	sim      SimulatorControl
	notifier Notifier
	activity activity.Recorder
}

func NewHandler(queries *db.Queries, sim SimulatorControl, notifier Notifier, recorder activity.Recorder) *Handler {
	return &Handler{queries: queries, sim: sim, notifier: notifier, activity: recorder}
}

// record adds an entry about machine d to the user's activity log.
func (h *Handler) record(r *http.Request, action string, d db.Device) {
	h.activity.Record(r.Context(), d.UserID, activity.Entry{
		Action:      action,
		SubjectType: activity.SubjectMachine,
		SubjectID:   &d.ID,
		SubjectName: d.Name,
	})
}

func (h *Handler) notifyUpdated(d db.Device) {
	h.notifier.Send(d.UserID, realtime.Event{Type: realtime.EventDeviceUpdated, Data: d})
}

type createRequest struct {
	Name string `json:"name"`
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

// userAndDeviceID reads the authenticated user and the {id} URL parameter.
// On failure it has already written the error response and returns ok=false.
func userAndDeviceID(w http.ResponseWriter, r *http.Request) (userID, deviceID uuid.UUID, ok bool) {
	userID, ok = auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return uuid.Nil, uuid.Nil, false
	}

	deviceID, err := uuid.Parse(chi.URLParam(r, "id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid device id")
		return uuid.Nil, uuid.Nil, false
	}
	return userID, deviceID, true
}

func (h *Handler) Create(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	var req createRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" {
		writeError(w, http.StatusBadRequest, "name is required")
		return
	}

	device, err := h.queries.CreateDevice(r.Context(), userID, req.Name)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not create device")
		return
	}

	h.notifyUpdated(device)
	h.record(r, activity.MachineAdded, device)
	writeJSON(w, http.StatusCreated, device)
}

func (h *Handler) List(w http.ResponseWriter, r *http.Request) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return
	}

	devices, err := h.queries.ListDevicesByUser(r.Context(), userID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not list devices")
		return
	}

	writeJSON(w, http.StatusOK, devices)
}

func (h *Handler) Get(w http.ResponseWriter, r *http.Request) {
	userID, id, ok := userAndDeviceID(w, r)
	if !ok {
		return
	}

	device, err := h.queries.GetDevice(r.Context(), id, userID)
	if err != nil {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}

	writeJSON(w, http.StatusOK, device)
}

func (h *Handler) Delete(w http.ResponseWriter, r *http.Request) {
	userID, id, ok := userAndDeviceID(w, r)
	if !ok {
		return
	}

	// Read first, so the activity log can name what was deleted.
	device, err := h.queries.GetDevice(r.Context(), id, userID)
	if err != nil {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}
	if err := h.queries.DeleteDevice(r.Context(), id, userID); err != nil {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}
	h.record(r, activity.MachineDeleted, device)

	// The device is gone, so its simulation must stop too. A failure here
	// is only logged: the delete itself succeeded, and the next backend
	// start re-syncs every device's state with the simulator anyway.
	if err := h.sim.Clear(id); err != nil {
		log.Printf("devices: could not clear simulator command for deleted device %s: %v", id, err)
	}

	h.notifier.Send(userID, realtime.Event{
		Type: realtime.EventDeviceDeleted,
		Data: realtime.DeviceDeletedData{DeviceID: id},
	})
	w.WriteHeader(http.StatusNoContent)
}

// updateRequest holds the fields PATCH /devices/{id} can change. A field
// that is left out keeps its current value.
type updateRequest struct {
	Name          *string  `json:"name"`
	Kind          *string  `json:"kind"`
	WorkingWidthM *float64 `json:"working_width_m"`
	SimSpeedKmh   *float64 `json:"sim_speed_kmh"`
}

const (
	minWorkingWidthM = 0.5
	maxWorkingWidthM = 60
	minSimSpeedKmh   = 1
	maxSimSpeedKmh   = 120
)

// Update handles PATCH /devices/{id}: rename a machine, set its kind, its
// working width or its simulation speed. A new speed reaches a running
// simulation straight away.
func (h *Handler) Update(w http.ResponseWriter, r *http.Request) {
	userID, id, ok := userAndDeviceID(w, r)
	if !ok {
		return
	}

	var req updateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}

	current, err := h.queries.GetDevice(r.Context(), id, userID)
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not load device")
		return
	}

	d := db.DeviceDetails{
		Name: current.Name, Kind: current.Kind, WorkingWidthM: current.WorkingWidthM, SimSpeedKmh: current.SimSpeedKmh,
	}
	if req.Name != nil {
		d.Name = strings.TrimSpace(*req.Name)
		if d.Name == "" {
			writeError(w, http.StatusBadRequest, "name can't be empty")
			return
		}
	}
	if req.Kind != nil {
		if !slices.Contains(db.Kinds, *req.Kind) {
			writeError(w, http.StatusBadRequest, "kind must be one of: "+strings.Join(db.Kinds, ", "))
			return
		}
		d.Kind = *req.Kind
	}
	if req.WorkingWidthM != nil {
		if *req.WorkingWidthM < minWorkingWidthM || *req.WorkingWidthM > maxWorkingWidthM {
			writeError(w, http.StatusBadRequest, "working_width_m must be between 0.5 and 60")
			return
		}
		d.WorkingWidthM = *req.WorkingWidthM
	}
	if req.SimSpeedKmh != nil {
		if *req.SimSpeedKmh < minSimSpeedKmh || *req.SimSpeedKmh > maxSimSpeedKmh {
			writeError(w, http.StatusBadRequest, "sim_speed_kmh must be between 1 and 120")
			return
		}
		d.SimSpeedKmh = *req.SimSpeedKmh
	}

	device, err := h.queries.UpdateDeviceDetails(r.Context(), id, userID, d)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not update device")
		return
	}

	// The speed travels in the simulator's command, so send it again.
	if device.SimSpeedKmh != current.SimSpeedKmh {
		if err := syncDevice(h.sim, device); err != nil {
			log.Printf("devices: could not send the new speed of %s to the simulator: %v", device.ID, err)
		}
	}

	h.notifyUpdated(device)
	h.record(r, activity.MachineUpdated, device)
	writeJSON(w, http.StatusOK, device)
}
