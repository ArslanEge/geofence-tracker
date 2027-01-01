// Package telemetry receives devices' position updates over MQTT
// (published by the simulator today, by real GPS hardware later). For each
// position it works out the speed and heading, updates the device, records
// it in the history, checks the fields and their rules for alarms (see
// ingest.go), and pushes the position and any alarms to the owner's open
// browsers.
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
	"github.com/jackc/pgx/v5/pgxpool"

	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/realtime"
)

// topicFilter matches every device's telemetry topic at once: "+" is MQTT's
// single-level wildcard, so "devices/<any-one-segment>/telemetry" matches.
const topicFilter = "devices/+/telemetry"

const (
	subscribeTimeout = 10 * time.Second
	ingestTimeout    = 5 * time.Second
)

var errUnexpectedTopic = errors.New("topic does not look like devices/<id>/telemetry")

// payload is the JSON body a device publishes on its telemetry topic.
type payload struct {
	Lat       float64   `json:"lat"`
	Lon       float64   `json:"lon"`
	Timestamp time.Time `json:"timestamp"`
}

// Notifier pushes an event to one user's browsers. *realtime.Hub
// implements it; tests can pass a fake.
type Notifier interface {
	Send(userID uuid.UUID, ev realtime.Event)
}

// Subscriber processes incoming telemetry.
type Subscriber struct {
	pool     *pgxpool.Pool
	notifier Notifier
}

func NewSubscriber(pool *pgxpool.Pool, notifier Notifier) *Subscriber {
	return &Subscriber{pool: pool, notifier: notifier}
}

// Subscribe registers the telemetry subscription on client. It is meant to
// be called from the MQTT client's on-connect hook (see internal/broker) so
// the subscription is restored after every reconnect.
func (s *Subscriber) Subscribe(client mqtt.Client) error {
	token := client.Subscribe(topicFilter, 1, func(_ mqtt.Client, msg mqtt.Message) {
		// Handle each message on its own goroutine so slow database work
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

	ctx, cancel := context.WithTimeout(context.Background(), ingestTimeout)
	defer cancel()

	result, err := ingest(ctx, s.pool, deviceID, p)
	if err != nil {
		log.Printf("telemetry: could not process position of device %s: %v", deviceID, err)
		return
	}

	// Only after the transaction committed: the browser never hears about
	// a position or alarm that isn't in the database.
	userID := result.owner.UserID
	s.notifier.Send(userID, realtime.Event{
		Type: realtime.EventPosition,
		Data: realtime.PositionData{
			DeviceID:      deviceID,
			Lat:           p.Lat,
			Lon:           p.Lon,
			Timestamp:     p.Timestamp,
			SpeedKmh:      result.motion.SpeedKmh,
			HeadingDeg:    result.owner.HeadingDeg,
			Status:        devicesdb.StatusOf(result.owner.SimStatus, &p.Timestamp, p.Timestamp),
			RouteProgress: result.owner.RouteProgress,
		},
	})
	if result.owner.SignalWasLost {
		log.Printf("telemetry: %s is reporting again", result.owner.Name)
	}
	for _, a := range result.alarms {
		log.Printf("alarm: %s %s", a.DeviceName, a.Kind)
		s.notifier.Send(userID, realtime.Event{Type: realtime.EventAlarm, Data: a})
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
