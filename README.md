# GeoFence Tracker

Real-time vehicle/device tracking and geofencing platform. Built to learn Go
and showcase as a portfolio project.

## Status: Phase 3 complete - device + geofence CRUD, map + polygon drawing

- backend/    -> Go (chi + pgx + sqlc), modular monolith
- simulator/  -> Go, will generate fake GPS data over MQTT
- frontend/   -> React + TypeScript - MapLibre GL JS map with Terra Draw
  polygon drawing, auth (register/login), device and geofence management
- migrations/ -> goose migration files, applied automatically by the `migrate` service
- docker-compose.yml -> PostgreSQL+PostGIS, Mosquitto (MQTT broker), goose migrations, backend, simulator

## Tools required to run the project (not yet installed)

- Go 1.23+        -> https://go.dev/dl/
- Docker Desktop  -> https://www.docker.com/products/docker-desktop/
- Node.js (installed)

## Running the frontend locally

```bash
cd frontend
npm install
npm run dev
```

By default it talks to the backend at `http://localhost:8080` (the port
docker-compose publishes). Set `VITE_API_URL` to point elsewhere.

## API so far

All `/devices` and `/geofences` routes require `Authorization: Bearer <token>`.

- `POST /auth/register` - { email, password } -> { token }
- `POST /auth/login` - { email, password } -> { token }
- `POST /devices` - { name } -> device
- `GET /devices` - list the authenticated user's devices
- `GET /devices/{id}` - get one device
- `DELETE /devices/{id}` - delete a device
- `POST /geofences` - { name, area: GeoJSON polygon } -> geofence
- `GET /geofences` - list the authenticated user's geofences
- `GET /geofences/{id}` - get one geofence
- `DELETE /geofences/{id}` - delete a geofence

## Phases

| Phase | Content |
|---|---|
| 0 | Technology decisions |
| 1 | Project skeleton |
| 2 | Auth (sign-up/sign-in, JWT) |
| 3 | Device + Geofence CRUD, map + polygon/route drawing - done |
| 4 | Simulator + MQTT telemetry |
| 5 | Live tracking (WebSocket) |
| 6 | Geofence violation/alarm engine |
| 7 | Location history |
| 8 | Polish + Hetzner deploy |
