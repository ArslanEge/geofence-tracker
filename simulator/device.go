package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math"
	"sync"
	"sync/atomic"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

// command is the retained message the backend publishes on
// "sim/devices/<id>/command". It mirrors backend/internal/simcontrol.Command.
type command struct {
	State    string          `json:"state"` // "running" or "paused"
	Route    json.RawMessage `json:"route"` // GeoJSON LineString
	SpeedKmh float64         `json:"speed_kmh"`
	// From is where the machine last reported, if it ever did. A device
	// starts there (on the closest point of its route) rather than at the
	// route's first point, so a restart doesn't make it jump. A device that
	// is already driving ignores it: its own position is newer.
	From *position `json:"from,omitempty"`
}

type position struct {
	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
}

// telemetryPayload is what a device publishes on "devices/<id>/telemetry".
// It is the same message a real GPS tracker would send, so the backend
// can't tell (and doesn't need to know) whether a device is simulated.
type telemetryPayload struct {
	Lat       float64   `json:"lat"`
	Lon       float64   `json:"lon"`
	Timestamp time.Time `json:"timestamp"`
}

// simDevice is one simulated GPS device driving along its route.
type simDevice struct {
	id       string
	routeKey string // identifies the route it was started with
	path     path
	cancel   context.CancelFunc

	// speedMps is stored as float64 bits: the fleet changes it from the
	// MQTT callback while run reads it on the device's own goroutine.
	speedMps atomic.Uint64

	// paused is flipped by the fleet (from the MQTT callback goroutine)
	// and read by run (on this device's own goroutine), so it is atomic.
	paused atomic.Bool

	// traveled is the distance driven so far, ping-ponging along the path
	// (see pingPong). It is set once when the device starts and then only
	// advanced by run.
	mu       sync.Mutex
	traveled float64
}

// setSpeedKmh sets the driving speed and reports whether it changed.
func (d *simDevice) setSpeedKmh(kmh float64) bool {
	next := math.Float64bits(kmh * 1000 / 3600)
	return d.speedMps.Swap(next) != next
}

func (d *simDevice) speed() float64 {
	return math.Float64frombits(d.speedMps.Load())
}

// run publishes the device's position every interval until ctx is
// cancelled. While running it moves speedMps along the route; while paused
// it stays put but keeps reporting, like a parked vehicle's tracker would.
func (d *simDevice) run(ctx context.Context, client mqtt.Client, interval time.Duration) {
	topic := fmt.Sprintf("devices/%s/telemetry", d.id)

	// Report the starting point straight away instead of after one tick.
	publishPosition(client, topic, d.position(0))

	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			step := 0.0
			if !d.paused.Load() {
				step = d.speed() * interval.Seconds()
			}
			publishPosition(client, topic, d.position(step))
		}
	}
}

// position advances the device by step meters and returns where it is.
func (d *simDevice) position(step float64) point {
	d.mu.Lock()
	defer d.mu.Unlock()
	d.traveled += step
	return d.path.at(pingPong(d.traveled, d.path.total))
}

func publishPosition(client mqtt.Client, topic string, pos point) {
	body, err := json.Marshal(telemetryPayload{Lat: pos.Lat, Lon: pos.Lon, Timestamp: time.Now().UTC()})
	if err != nil {
		log.Printf("simulator: could not encode telemetry: %v", err)
		return
	}

	token := client.Publish(topic, 1, false, body)
	if !token.WaitTimeout(5 * time.Second) {
		log.Printf("simulator: timed out publishing to %s", topic)
		return
	}
	if err := token.Error(); err != nil {
		log.Printf("simulator: could not publish to %s: %v", topic, err)
	}
}
