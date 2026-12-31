package main

import (
	"context"
	"log"
	"net/http"

	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/auth"
	authdb "geofence-tracker/backend/internal/auth/db"
	"geofence-tracker/backend/internal/config"
	"geofence-tracker/backend/internal/devices"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	"geofence-tracker/backend/internal/geofence"
	geofencedb "geofence-tracker/backend/internal/geofence/db"
	"geofence-tracker/backend/internal/server"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	pool, err := pgxpool.New(context.Background(), cfg.DatabaseURL)
	if err != nil {
		log.Fatalf("unable to connect to database: %v", err)
	}
	defer pool.Close()

	authHandler := auth.NewHandler(authdb.New(pool), cfg.JWTSecret)
	devicesHandler := devices.NewHandler(devicesdb.New(pool))
	geofenceHandler := geofence.NewHandler(geofencedb.New(pool))

	router := server.NewRouter(authHandler, devicesHandler, geofenceHandler, cfg.JWTSecret)

	log.Printf("geofence-tracker backend listening on %s", cfg.Addr)
	if err := http.ListenAndServe(cfg.Addr, router); err != nil {
		log.Fatal(err)
	}
}
