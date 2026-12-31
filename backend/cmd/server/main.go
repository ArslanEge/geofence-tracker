package main

import (
	"context"
	"log"
	"net/http"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/auth"
	authdb "geofence-tracker/backend/internal/auth/db"
	"geofence-tracker/backend/internal/broker"
	"geofence-tracker/backend/internal/config"
	"geofence-tracker/backend/internal/devices"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/geofence"
	geofencedb "geofence-tracker/backend/internal/geofence/db"
	"geofence-tracker/backend/internal/realtime"
	"geofence-tracker/backend/internal/server"
	"geofence-tracker/backend/internal/simcontrol"
	"geofence-tracker/backend/internal/telemetry"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("unable to connect to database: %v", err)
	}
	defer pool.Close()

	devicesQueries := devicesdb.New(pool)

	// Pushes live updates to the browsers connected on /ws.
	hub := realtime.NewHub()

	// One MQTT connection for the whole backend. The hook below runs after
	// the first connect and after every reconnect (in its own goroutine):
	//   - the telemetry subscription is remade, since a clean session loses it
	//   - every device's simulation state is re-published from the database,
	//     since Mosquitto keeps retained messages in memory and loses them
	//     when it restarts
	telemetrySubscriber := telemetry.NewSubscriber(devicesQueries, hub)
	mqttClient, err := broker.Connect(cfg.MQTTBrokerURL, "geofence-tracker-backend", func(c mqtt.Client) {
		if err := telemetrySubscriber.Subscribe(c); err != nil {
			log.Printf("telemetry: subscribe failed: %v", err)
		} else {
			log.Println("telemetry: subscribed to devices/+/telemetry")
		}

		if err := devices.SyncAllToSimulator(ctx, devicesQueries, simcontrol.NewPublisher(c)); err != nil {
			log.Printf("simcontrol: sync failed: %v", err)
		} else {
			log.Println("simcontrol: simulator state synced from the database")
		}
	})
	if err != nil {
		log.Fatalf("unable to connect to MQTT broker: %v", err)
	}
	defer mqttClient.Disconnect(250)

	simPublisher := simcontrol.NewPublisher(mqttClient)

	authHandler := auth.NewHandler(authdb.New(pool), cfg.JWTSecret)
	devicesHandler := devices.NewHandler(devicesQueries, simPublisher, hub)
	geofenceHandler := geofence.NewHandler(geofencedb.New(pool))

	router := server.NewRouter(authHandler, devicesHandler, geofenceHandler, realtime.Handler(hub, cfg.JWTSecret), cfg.JWTSecret)

	log.Printf("geofence-tracker backend listening on %s", cfg.Addr)
	if err := http.ListenAndServe(cfg.Addr, router); err != nil {
		log.Fatal(err)
	}
}
