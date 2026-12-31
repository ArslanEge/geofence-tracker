// The simulator stands in for real GPS hardware. It knows nothing about the
// database or users: it only speaks MQTT, exactly like a real device would.
//
//   - It subscribes to "sim/devices/+/command", where the backend keeps one
//     retained command per device (route + running/paused). An empty
//     retained message means "stopped".
//   - For every running or paused device it publishes the device's position
//     to "devices/<id>/telemetry", moving it along its route.
//
// Files: config.go (environment), mqtt.go (broker connection), fleet.go
// (applying commands to devices), device.go (one simulated device),
// geo.go (distances and positions along a route).
package main

import (
	"context"
	"log"
	"os/signal"
	"syscall"
)

func main() {
	cfg, err := loadConfig()
	if err != nil {
		log.Fatal(err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	f := newFleet(ctx, cfg.PublishInterval)
	client := newMQTTClient(cfg, f.handleCommand)

	if err := connect(ctx, client); err != nil {
		if ctx.Err() != nil {
			return // stopped while still waiting for the broker
		}
		log.Fatalf("simulator: could not connect to MQTT broker: %v", err)
	}
	log.Printf("simulator: connected to %s, waiting for commands", cfg.MQTTBrokerURL)

	<-ctx.Done()
	log.Println("simulator: shutting down")

	// Disconnect first so no new command can start a device, then wait for
	// the running ones (their context is already cancelled) to finish.
	client.Disconnect(250)
	f.wait()
	log.Println("simulator: stopped")
}
