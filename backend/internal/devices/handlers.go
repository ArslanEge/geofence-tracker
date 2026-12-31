package devices

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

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
}

func NewHandler(queries *db.Queries, sim SimulatorControl, notifier Notifier) *Handler {
	return &Handler{queries: queries, sim: sim, notifier: notifier}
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

	if err := h.queries.DeleteDevice(r.Context(), id, userID); err != nil {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}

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
