package main

import (
	"fmt"
	"os"
	"time"
)

// Config holds everything the simulator reads from its environment at
// startup, plus fixed defaults.
type Config struct {
	MQTTBrokerURL   string
	ClientID        string
	PublishInterval time.Duration
}

// loadConfig reads and validates the required environment variables.
func loadConfig() (Config, error) {
	cfg := Config{
		MQTTBrokerURL:   os.Getenv("MQTT_BROKER_URL"),
		ClientID:        "geofence-tracker-simulator",
		PublishInterval: 2 * time.Second,
	}

	if cfg.MQTTBrokerURL == "" {
		return cfg, fmt.Errorf("MQTT_BROKER_URL environment variable is required")
	}

	return cfg, nil
}
