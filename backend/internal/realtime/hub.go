// Package realtime pushes live updates to the browser over WebSocket.
//
// Protocol (all messages are JSON text frames):
//
//	browser -> server, once, right after connecting:
//	  {"type":"auth","token":"<JWT>"}
//	server -> browser:
//	  {"type":"ready"}                                  authenticated, events follow
//	  {"type":"position","data":{"device_id","lat","lon","timestamp",
//	                             "speed_kmh","heading_deg","status","route_progress"}}
//	  {"type":"device_updated","data":<device>}          created, edited, new route,
//	                                                     start/pause/stop, signal lost
//	  {"type":"device_deleted","data":{"device_id"}}
//	  {"type":"alarm","data":<alarm>}                    a new alert
//	  {"type":"alarms_reviewed","data":{"ids","reviewed_at"}}
//
// A browser cannot set an Authorization header on a WebSocket, so the JWT
// is sent as the first message instead. If it is missing or invalid, the
// server closes the connection with status 1008 (policy violation).
//
// Every user only receives events about their own devices.
package realtime

import (
	"encoding/json"
	"log"
	"sync"
	"time"

	"github.com/google/uuid"
)

// Event types sent to the browser.
const (
	EventReady          = "ready"
	EventPosition       = "position"
	EventDeviceUpdated  = "device_updated"
	EventDeviceDeleted  = "device_deleted"
	EventAlarm          = "alarm"
	EventAlarmsReviewed = "alarms_reviewed"
)

// Event is one message sent to the browser.
type Event struct {
	Type string `json:"type"`
	Data any    `json:"data,omitempty"`
}

// PositionData is the payload of a "position" event.
type PositionData struct {
	DeviceID   uuid.UUID `json:"device_id"`
	Lat        float64   `json:"lat"`
	Lon        float64   `json:"lon"`
	Timestamp  time.Time `json:"timestamp"`
	SpeedKmh   *float64  `json:"speed_kmh"`
	HeadingDeg *float64  `json:"heading_deg"`
	// Status is the machine's status now that it has reported (see
	// devices/db.StatusOf): a position always means it has a signal.
	Status        string   `json:"status"`
	RouteProgress *float64 `json:"route_progress"`
}

// DeviceDeletedData is the payload of a "device_deleted" event.
type DeviceDeletedData struct {
	DeviceID uuid.UUID `json:"device_id"`
}

// Hub keeps track of every connected browser, grouped by user, and
// delivers events to them. It is safe for concurrent use: HTTP handlers and
// MQTT callbacks call Send from many goroutines at once.
type Hub struct {
	mu      sync.RWMutex
	clients map[uuid.UUID]map[*client]struct{} // userID -> that user's open connections
}

func NewHub() *Hub {
	return &Hub{clients: make(map[uuid.UUID]map[*client]struct{})}
}

// Send delivers ev to every open connection of userID. It never blocks: a
// connection whose send buffer is full is too slow to keep up, so it is
// dropped instead of holding up everyone else. The browser reconnects and
// reloads its data.
func (h *Hub) Send(userID uuid.UUID, ev Event) {
	body, err := json.Marshal(ev)
	if err != nil {
		log.Printf("realtime: could not encode %s event: %v", ev.Type, err)
		return
	}

	var tooSlow []*client

	h.mu.RLock()
	for c := range h.clients[userID] {
		select {
		case c.send <- body:
		default:
			tooSlow = append(tooSlow, c)
		}
	}
	h.mu.RUnlock()

	for _, c := range tooSlow {
		log.Printf("realtime: dropping a slow connection of user %s", userID)
		h.unregister(c)
	}
}

func (h *Hub) register(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	if h.clients[c.userID] == nil {
		h.clients[c.userID] = make(map[*client]struct{})
	}
	h.clients[c.userID][c] = struct{}{}
}

// unregister removes c and closes its send channel, which makes c's write
// loop close the WebSocket. It is safe to call more than once.
//
// The channel is closed while holding the write lock, and Send only writes
// to channels while holding the read lock, so Send can never write to a
// channel that has already been closed.
func (h *Hub) unregister(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()

	conns, ok := h.clients[c.userID]
	if !ok {
		return
	}
	if _, ok := conns[c]; !ok {
		return
	}

	delete(conns, c)
	if len(conns) == 0 {
		delete(h.clients, c.userID)
	}
	close(c.send)
}
