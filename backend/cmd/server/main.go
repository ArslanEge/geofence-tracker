package main

import (
	"context"
	"errors"
	"log"
	"net/http"
	"os/signal"
	"syscall"
	"time"

	mqtt "github.com/eclipse/paho.mqtt.golang"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/activity"
	activitydb "geofence-tracker/backend/internal/activity/db"
	"geofence-tracker/backend/internal/alarms"
	alarmsdb "geofence-tracker/backend/internal/alarms/db"
	"geofence-tracker/backend/internal/auth"
	authdb "geofence-tracker/backend/internal/auth/db"
	"geofence-tracker/backend/internal/broker"
	"geofence-tracker/backend/internal/config"
	"geofence-tracker/backend/internal/devices"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/fieldstats"
	fieldstatsdb "geofence-tracker/backend/internal/fieldstats/db"
	"geofence-tracker/backend/internal/geofence"
	geofencedb "geofence-tracker/backend/internal/geofence/db"
	"geofence-tracker/backend/internal/history"
	historydb "geofence-tracker/backend/internal/history/db"
	"geofence-tracker/backend/internal/realtime"
	"geofence-tracker/backend/internal/reports"
	reportsdb "geofence-tracker/backend/internal/reports/db"
	"geofence-tracker/backend/internal/seed"
	"geofence-tracker/backend/internal/server"
	"geofence-tracker/backend/internal/simcontrol"
	"geofence-tracker/backend/internal/telemetry"
)

// shutdownTimeout is how long in-flight HTTP requests get to finish when
// the backend is asked to stop (e.g. by `docker compose down`).
const shutdownTimeout = 10 * time.Second

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	// Cancelled on Ctrl+C or SIGTERM; everything long-running stops with it.
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("unable to connect to database: %v", err)
	}
	defer pool.Close()

	// Runs before the MQTT connection below, so the seeded machines' states
	// are sent to the simulator together with everything else.
	if cfg.Seed {
		account := seed.Account{Email: cfg.DemoEmail, Password: cfg.DemoPassword}
		if err := seed.Run(ctx, pool, account, time.Now()); err != nil {
			log.Fatalf("seeding the demo farm failed: %v", err)
		}
	}

	devicesQueries := devicesdb.New(pool)

	// Pushes live updates to the browsers connected on /ws.
	hub := realtime.NewHub()

	// One MQTT connection for the whole backend. The hook below runs after
	// the first connect and after every reconnect (in its own goroutine):
	//   - the telemetry subscription is remade, since a clean session loses it
	//   - every device's simulation state is re-published from the database,
	//     since Mosquitto keeps retained messages in memory and loses them
	//     when it restarts
	telemetrySubscriber := telemetry.NewSubscriber(pool, hub)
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

	// Keeps the simulator's retained commands, with each machine's latest
	// position, fresh even if the simulator restarts on its own.
	go devices.KeepSimulatorInSync(ctx, devicesQueries, simcontrol.NewPublisher(mqttClient))

	// Raises a "no_signal" alert when a running machine goes quiet. A
	// missing message can't trigger anything, so this checks on a timer.
	go alarms.WatchSignal(ctx, pool, hub)

	activityQueries := activitydb.New(pool)
	activityLog := activity.NewLog(activityQueries)
	fieldStatsQueries := fieldstatsdb.New(pool)

	router := server.NewRouter(server.Handlers{
		Auth:       auth.NewHandler(authdb.New(pool), cfg.JWTSecret),
		Devices:    devices.NewHandler(devicesQueries, simcontrol.NewPublisher(mqttClient), hub, activityLog),
		Geofences:  geofence.NewHandler(geofencedb.New(pool), activityLog),
		FieldStats: fieldstats.NewHandler(fieldStatsQueries),
		Alarms:     alarms.NewHandler(alarmsdb.New(pool)),
		History:    history.NewHandler(historydb.New(pool)),
		Reports:    reports.NewHandler(reportsdb.New(pool), devicesQueries, fieldStatsQueries),
		Activity:   activity.NewHandler(activityQueries),
		WebSocket:  realtime.Handler(hub, cfg.JWTSecret),
	}, cfg.JWTSecret)

	srv := &http.Server{
		Addr:    cfg.Addr,
		Handler: router,
		// Drops clients that open a connection but never finish sending the
		// request headers, so they can't tie up the server.
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		log.Printf("geofence-tracker backend listening on %s", cfg.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			log.Fatalf("http server: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("shutting down: waiting for in-flight requests")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()
	// Stops accepting new requests and waits for running ones. Open
	// WebSockets are not waited for; they close when the process exits and
	// the browsers reconnect to the next backend.
	if err := srv.Shutdown(shutdownCtx); err != nil {
		log.Printf("shutdown: %v", err)
	}

	// Leave every machine's latest position in the simulator's retained
	// commands, so a simulator started after this picks them up where they
	// are instead of where they were at the last periodic sync.
	if err := devices.SyncAllToSimulator(shutdownCtx, devicesQueries, simcontrol.NewPublisher(mqttClient)); err != nil {
		log.Printf("shutdown: final simulator sync failed: %v", err)
	}
	log.Println("stopped")
}
