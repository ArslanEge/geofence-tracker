// Package simcontrol tells the simulator what each device should be doing.
//
// The desired state of every simulated device lives in Postgres
// (devices.route and devices.sim_status). This package mirrors that state
// to MQTT as one retained message per device on
// "sim/devices/<device-id>/command":
//
//   - running or paused -> a retained Command (route + state + speed)
//   - stopped           -> the retained message is cleared (empty payload)
//
// Because the messages are retained, the broker keeps the latest one per
// device and hands it to the simulator as soon as it subscribes. A
// simulator that restarts therefore picks up every device's current state
// without polling and without access to the database.
//
// The "sim/" prefix keeps these commands apart from the device-facing
// "devices/<id>/telemetry" topic: a real GPS tracker would only ever
// publish telemetry and would never receive a route.
package simcontrol

import (
	"encoding/json"
	"errors"
	"fmt"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/google/uuid"
)

// publishTimeout bounds how long an HTTP request waits for the broker to
// acknowledge a command. Without it, a request could hang while the client
// is reconnecting.
const publishTimeout = 5 * time.Second

// Command is the JSON payload of a retained "sim/devices/<id>/command"
// message. The simulator decodes the same shape.
type Command struct {
	State    string          `json:"state"` // "running" or "paused"
	Route    json.RawMessage `json:"route"` // GeoJSON LineString
	SpeedKmh float64         `json:"speed_kmh"`
	// From is the machine's last reported position, if any. The simulator
	// starts the machine on the closest point of its route instead of at
	// the route's first point, so restarting it doesn't make machines jump.
	From *Position `json:"from,omitempty"`
}

// Position is a WGS84 coordinate.
type Position struct {
	Lat float64 `json:"lat"`
	Lon float64 `json:"lon"`
}

// CommandTopic returns the command topic for one device.
func CommandTopic(deviceID uuid.UUID) string {
	return fmt.Sprintf("sim/devices/%s/command", deviceID)
}

// Publisher sends simulator commands over an existing MQTT connection.
type Publisher struct {
	client mqtt.Client
}

func NewPublisher(client mqtt.Client) *Publisher {
	return &Publisher{client: client}
}

// Publish stores cmd as the device's retained desired state.
func (p *Publisher) Publish(deviceID uuid.UUID, cmd Command) error {
	body, err := json.Marshal(cmd)
	if err != nil {
		return err
	}
	return p.publish(CommandTopic(deviceID), body)
}

// Clear removes the device's retained command. An empty retained payload is
// how MQTT deletes a retained message; the simulator treats it as "stop".
func (p *Publisher) Clear(deviceID uuid.UUID) error {
	return p.publish(CommandTopic(deviceID), []byte{})
}

func (p *Publisher) publish(topic string, body []byte) error {
	token := p.client.Publish(topic, 1, true, body)
	if !token.WaitTimeout(publishTimeout) {
		return errors.New("simcontrol: timed out waiting for the MQTT broker")
	}
	return token.Error()
}
