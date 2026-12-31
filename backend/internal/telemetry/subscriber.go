// Package telemetry receives devices' position updates over MQTT
// (published by the simulator today, by real GPS hardware later) and keeps
// each device's latest known position up to date in Postgres.
package telemetry

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"strings"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/google/uuid"

	devicesdb "geofence-tracker/backend/internal/devices/db"
)

// topicFilter matches every device's telemetry topic at once: "+" is MQTT's
// single-level wildcard, so "devices/<any-one-segment>/telemetry" matches.
const topicFilter = "devices/+/telemetry"

const subscribeTimeout = 10 * time.Second

var errUnexpectedTopic = errors.New("topic does not look like devices/<id>/telemetry")

// payload is the JSON body a device publishes on its telemetry topic.
type payload struct {
	Lat       float64   `json:"lat"`
	Lon       float64   `json:"lon"`
	Timestamp time.Time `json:"timestamp"`
}

// Subscriber writes incoming telemetry to the devices table.
type Subscriber struct {
	devices *devicesdb.Queries
}

func NewSubscriber(devices *devicesdb.Queries) *Subscriber {
	return &Subscriber{devices: devices}
}

// Subscribe registers the telemetry subscription on client. It is meant to
// be called from the MQTT client's on-connect hook (see internal/broker) so
// the subscription is restored after every reconnect.
func (s *Subscriber) Subscribe(client mqtt.Client) error {
	token := client.Subscribe(topicFilter, 1, func(_ mqtt.Client, msg mqtt.Message) {
		// Handle each message on its own goroutine so one slow DB write
		// can't hold up the MQTT client's receive loop.
		go s.handleMessage(msg.Topic(), msg.Payload())
	})
	if !token.WaitTimeout(subscribeTimeout) {
		return errors.New("telemetry: timed out subscribing")
	}
	return token.Error()
}

func (s *Subscriber) handleMessage(topic string, raw []byte) {
	deviceID, err := deviceIDFromTopic(topic)
	if err != nil {
		log.Printf("telemetry: ignoring message on %q: %v", topic, err)
		return
	}

	var p payload
	if err := json.Unmarshal(raw, &p); err != nil {
		log.Printf("telemetry: invalid payload on %q: %v", topic, err)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := s.devices.UpdateDevicePosition(ctx, deviceID, p.Lat, p.Lon, p.Timestamp); err != nil {
		log.Printf("telemetry: could not update device %s: %v", deviceID, err)
	}
}

// deviceIDFromTopic pulls the UUID out of "devices/<uuid>/telemetry".
func deviceIDFromTopic(topic string) (uuid.UUID, error) {
	parts := strings.Split(topic, "/")
	if len(parts) != 3 || parts[0] != "devices" || parts[2] != "telemetry" {
		return uuid.Nil, errUnexpectedTopic
	}
	return uuid.Parse(parts[1])
}
