package devices

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"geofence-tracker/backend/internal/activity"
	"geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/simcontrol"
)

// SimulatorControl is what this package needs from internal/simcontrol. It
// is an interface so the handlers can be tested without a real MQTT broker.
type SimulatorControl interface {
	Publish(deviceID uuid.UUID, cmd simcontrol.Command) error
	Clear(deviceID uuid.UUID) error
}

// syncDevice mirrors one device's desired simulation state (stored in
// Postgres) to the simulator. The database is the source of truth; the
// retained MQTT command is just a copy of it.
func syncDevice(sim SimulatorControl, d db.Device) error {
	if d.Route == nil || d.SimStatus == db.SimStatusStopped {
		return sim.Clear(d.ID)
	}
	cmd := simcontrol.Command{
		State:    d.SimStatus,
		Route:    d.Route,
		SpeedKmh: d.SimSpeedKmh,
	}
	if d.LastLat != nil && d.LastLon != nil {
		cmd.From = &simcontrol.Position{Lat: *d.LastLat, Lon: *d.LastLon}
	}
	return sim.Publish(d.ID, cmd)
}

// SyncAllToSimulator re-publishes every device's state. It runs once at
// backend startup, so the retained commands on the broker always match the
// database - even if an earlier publish failed or the broker lost its data.
func SyncAllToSimulator(ctx context.Context, queries *db.Queries, sim SimulatorControl) error {
	devices, err := queries.ListAllDevices(ctx)
	if err != nil {
		return err
	}
	for _, d := range devices {
		if err := syncDevice(sim, d); err != nil {
			return fmt.Errorf("device %s: %w", d.ID, err)
		}
	}
	return nil
}

// ResyncInterval is how often KeepSimulatorInSync re-publishes every
// machine's state.
const ResyncInterval = 10 * time.Second

// KeepSimulatorInSync re-publishes every machine's state, with its latest
// position, every ResyncInterval until ctx is cancelled. The retained
// commands then never hold a position older than that, so a simulator that
// restarts on its own picks its machines up close to where they were.
func KeepSimulatorInSync(ctx context.Context, queries *db.Queries, sim SimulatorControl) {
	ticker := time.NewTicker(ResyncInterval)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if err := SyncAllToSimulator(ctx, queries, sim); err != nil {
				log.Printf("simcontrol: periodic sync failed: %v", err)
			}
		}
	}
}

// lineString is just enough of GeoJSON to validate a route before it is
// sent to Postgres.
type lineString struct {
	Type        string      `json:"type"`
	Coordinates [][]float64 `json:"coordinates"`
}

func validateRoute(raw json.RawMessage) error {
	var ls lineString
	if err := json.Unmarshal(raw, &ls); err != nil || ls.Type != "LineString" {
		return errors.New("route must be a GeoJSON LineString")
	}
	if len(ls.Coordinates) < 2 {
		return errors.New("route needs at least two points")
	}
	for _, c := range ls.Coordinates {
		if len(c) < 2 || c[0] < -180 || c[0] > 180 || c[1] < -90 || c[1] > 90 {
			return errors.New("route contains an invalid [lng, lat] coordinate")
		}
	}
	return nil
}

type setRouteRequest struct {
	Route json.RawMessage `json:"route"`
}

// SetRoute handles PUT /devices/{id}/route. If the device is currently
// running or paused, the simulator is told about the new route right away
// and starts driving it from its first point.
func (h *Handler) SetRoute(w http.ResponseWriter, r *http.Request) {
	userID, id, ok := userAndDeviceID(w, r)
	if !ok {
		return
	}

	var req setRouteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "invalid request body")
		return
	}
	if err := validateRoute(req.Route); err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return
	}

	device, err := h.queries.SetDeviceRoute(r.Context(), id, userID, string(req.Route))
	if errors.Is(err, pgx.ErrNoRows) {
		writeError(w, http.StatusNotFound, "device not found")
		return
	}
	if err != nil {
		writeError(w, http.StatusBadRequest, "could not save route")
		return
	}

	h.record(r, activity.RouteSet, device)
	h.respondAfterSync(w, device)
}

type simulationRequest struct {
	Action string `json:"action"` // "start", "pause" or "stop"
}

// Simulation handles POST /devices/{id}/simulation. "start" also resumes a
// paused device from where it stopped.
func (h *Handler) Simulation(w http.ResponseWriter, r *http.Request) {
	userID, id, ok := userAndDeviceID(w, r)
	if !ok {
		return
	}

	var req simulationRequest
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

	var next, action string
	switch req.Action {
	case "start":
		if current.Route == nil {
			writeError(w, http.StatusConflict, "draw a route for this device first")
			return
		}
		next, action = db.SimStatusRunning, activity.SimulationStarted
	case "pause":
		if current.SimStatus != db.SimStatusRunning {
			writeError(w, http.StatusConflict, "only a running simulation can be paused")
			return
		}
		next, action = db.SimStatusPaused, activity.SimulationPaused
	case "stop":
		next, action = db.SimStatusStopped, activity.SimulationStopped
	default:
		writeError(w, http.StatusBadRequest, `action must be "start", "pause" or "stop"`)
		return
	}

	device, err := h.queries.SetDeviceSimStatus(r.Context(), id, userID, next)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "could not update simulation status")
		return
	}

	h.record(r, action, device)
	h.respondAfterSync(w, device)
}

// respondAfterSync pushes the device's new state to the simulator and to
// the user's open browsers, then writes the response. If the broker can't
// be reached, the change is still saved (the database is the source of
// truth and is re-synced when the backend reconnects), but the client is
// told the simulator didn't get it.
func (h *Handler) respondAfterSync(w http.ResponseWriter, device db.Device) {
	h.notifyUpdated(device)

	if err := syncDevice(h.sim, device); err != nil {
		log.Printf("devices: could not notify simulator about device %s: %v", device.ID, err)
		writeError(w, http.StatusBadGateway, "saved, but the simulator could not be reached")
		return
	}
	writeJSON(w, http.StatusOK, device)
}
