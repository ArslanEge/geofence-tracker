package main

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"strings"
	"sync"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
)

// fleet owns every simulated device and applies the backend's commands to
// them. It never touches the database: the retained MQTT commands are its
// only input, which is what keeps it interchangeable with real hardware.
type fleet struct {
	ctx      context.Context // cancelled when the simulator shuts down
	interval time.Duration

	mu      sync.Mutex
	devices map[string]*simDevice
	wg      sync.WaitGroup
}

func newFleet(ctx context.Context, interval time.Duration) *fleet {
	return &fleet{
		ctx:      ctx,
		interval: interval,
		devices:  make(map[string]*simDevice),
	}
}

// handleCommand is the MQTT callback for "sim/devices/+/command". The
// client it is called with is also used to publish the devices' telemetry.
//
// Because the commands are retained, the broker replays the latest one for
// every device each time we (re)subscribe, so this must be idempotent:
// applying the same command twice changes nothing.
func (f *fleet) handleCommand(client mqtt.Client, msg mqtt.Message) {
	id, err := deviceIDFromCommandTopic(msg.Topic())
	if err != nil {
		log.Printf("simulator: ignoring message on %q: %v", msg.Topic(), err)
		return
	}

	// An empty retained payload means the backend cleared the command:
	// the device was stopped or deleted.
	if len(msg.Payload()) == 0 {
		f.stop(id)
		return
	}

	var cmd command
	if err := json.Unmarshal(msg.Payload(), &cmd); err != nil {
		log.Printf("simulator: invalid command for %s: %v", id, err)
		return
	}
	if cmd.State != "running" && cmd.State != "paused" {
		log.Printf("simulator: unknown state %q for %s", cmd.State, id)
		return
	}
	if cmd.SpeedKmh <= 0 {
		log.Printf("simulator: invalid speed %v for %s", cmd.SpeedKmh, id)
		return
	}
	points, err := parseLineString(cmd.Route)
	if err != nil {
		log.Printf("simulator: invalid route for %s: %v", id, err)
		return
	}

	f.apply(client, id, cmd, points)
}

// apply starts, pauses, resumes or restarts one device so that it matches cmd.
func (f *fleet) apply(client mqtt.Client, id string, cmd command, points []point) {
	f.mu.Lock()
	defer f.mu.Unlock()

	paused := cmd.State == "paused"
	key := string(cmd.Route)

	if d, ok := f.devices[id]; ok {
		if d.routeKey == key {
			// Same route: the running/paused state or the speed may have
			// changed. The device carries on from where it is.
			if d.paused.Swap(paused) != paused {
				log.Printf("simulator: device %s is now %s", id, cmd.State)
			}
			if d.setSpeedKmh(cmd.SpeedKmh) {
				log.Printf("simulator: device %s now drives at %g km/h", id, cmd.SpeedKmh)
			}
			return
		}
		// A new route: start again, from the point of it closest to where
		// the machine is.
		d.cancel()
		delete(f.devices, id)
		log.Printf("simulator: device %s got a new route, restarting", id)
	}

	if f.ctx.Err() != nil {
		return // shutting down, don't start anything new
	}

	ctx, cancel := context.WithCancel(f.ctx)
	d := &simDevice{
		id:       id,
		routeKey: key,
		path:     newPath(points),
		cancel:   cancel,
	}
	d.paused.Store(paused)
	d.setSpeedKmh(cmd.SpeedKmh)
	if cmd.From != nil {
		d.traveled = d.path.locate(point{Lat: cmd.From.Lat, Lon: cmd.From.Lon})
	}
	f.devices[id] = d

	f.wg.Add(1)
	go func() {
		defer f.wg.Done()
		d.run(ctx, client, f.interval)
	}()

	log.Printf("simulator: device %s started (%s, %.0f m route, %g km/h, at %.0f m)", id, cmd.State, d.path.total, cmd.SpeedKmh, d.traveled)
}

// stop ends one device's simulation, if it is running.
func (f *fleet) stop(id string) {
	f.mu.Lock()
	defer f.mu.Unlock()

	if d, ok := f.devices[id]; ok {
		d.cancel()
		delete(f.devices, id)
		log.Printf("simulator: device %s stopped", id)
	}
}

// wait blocks until every device goroutine has returned. Call it after the
// fleet's context is cancelled.
func (f *fleet) wait() {
	f.wg.Wait()
}

// deviceIDFromCommandTopic pulls the ID out of "sim/devices/<id>/command".
func deviceIDFromCommandTopic(topic string) (string, error) {
	parts := strings.Split(topic, "/")
	if len(parts) != 4 || parts[0] != "sim" || parts[1] != "devices" || parts[3] != "command" || parts[2] == "" {
		return "", errors.New("topic does not look like sim/devices/<id>/command")
	}
	return parts[2], nil
}
