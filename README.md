# GeoFence Tracker

Real-time vehicle/device tracking and geofencing platform. Built to learn Go
and showcase as a portfolio project.

## Status: Phase 2 - auth (register/login, JWT)

- backend/    -> Go (chi + pgx + sqlc), modular monolith
- simulator/  -> Go, will generate fake GPS data over MQTT
- frontend/   -> React + TypeScript (MapLibre GL JS + Terra Draw)
- migrations/ -> goose migration files, applied automatically by the `migrate` service
- docker-compose.yml -> PostgreSQL+PostGIS, Mosquitto (MQTT broker), goose migrations, backend, simulator

## Tools required to run the project (not yet installed)

- Go 1.23+        -> https://go.dev/dl/
- Docker Desktop  -> https://www.docker.com/products/docker-desktop/
- Node.js (installed)

## Phases

| Phase | Content |
|---|---|
| 0 | Technology decisions |
| 1 | Project skeleton |
| 2 | Auth (sign-up/sign-in, JWT) - this commit |
| 3 | Device + Geofence CRUD, map + polygon/route drawing |
| 4 | Simulator + MQTT telemetry |
| 5 | Live tracking (WebSocket) |
| 6 | Geofence violation/alarm engine |
| 7 | Location history |
| 8 | Polish + Hetzner deploy |
