package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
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
	routeKey string // identifies the route + speed it was started with
	path     path
	speedMps float64
	cancel   context.CancelFunc

	// paused is flipped by the fleet (from the MQTT callback goroutine)
	// and read by run (on this device's own goroutine), so it is atomic.
	paused atomic.Bool
}

// run publishes the device's position every interval until ctx is
// cancelled. While running it moves speedMps along the route; while paused
// it stays put but keeps reporting, like a parked vehicle's tracker would.
func (d *simDevice) run(ctx context.Context, client mqtt.Client, interval time.Duration) {
	topic := fmt.Sprintf("devices/%s/telemetry", d.id)
	traveled := 0.0

	// Report the starting point straight away instead of after one tick.
	publishPosition(client, topic, d.path.at(0))

	ticker := time.NewTicker(interval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			if !d.paused.Load() {
				traveled += d.speedMps * interval.Seconds()
			}
			publishPosition(client, topic, d.path.at(pingPong(traveled, d.path.total)))
		}
	}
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
