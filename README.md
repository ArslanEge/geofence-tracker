# GeoFence Tracker

Real-time vehicle/device tracking and geofencing platform. Built to learn Go
and showcase as a portfolio project.

## Status: Phase 5 complete - live tracking over WebSocket

- backend/    -> Go (chi + pgx + sqlc), modular monolith
- simulator/  -> Go, stands in for real GPS hardware: drives devices along
  user-drawn routes and publishes their positions over MQTT
- frontend/   -> React + TypeScript - MapLibre GL JS map with Terra Draw
  (geofence polygons, device routes), auth, device and simulation controls,
  live device positions
- migrations/ -> goose migration files, applied automatically by the `migrate` service
- docker-compose.yml -> PostgreSQL+PostGIS, Mosquitto (MQTT broker), goose migrations, backend, simulator

## How the pieces talk to each other

```
Frontend --HTTP-----> Backend --SQL--> PostgreSQL + PostGIS
         <-WebSocket-   |  ^
                        |  |
        retained command|  |telemetry
                        v  |
                     Mosquitto (MQTT)
                        |  ^
                        v  |
                     Simulator (or, later, real GPS hardware)
```

1. In the frontend the user selects a device, draws its route with the line
   tool and presses Start / Pause / Stop.
2. The backend stores the route and the desired simulation state in Postgres
   (the source of truth) and mirrors it to MQTT as a **retained** command.
3. The simulator follows the commands and publishes each device's position.
4. The backend stores every device's latest position and pushes it over
   WebSocket to the owner's open browser tabs, so markers move live.

The simulator never touches the database - it only speaks MQTT, exactly like
a real tracker would, so it can later be swapped for real hardware without
changing the backend.

### MQTT topics

| Topic | Direction | Retained | Payload |
|---|---|---|---|
| `sim/devices/<id>/command` | backend -> simulator | yes | `{"state":"running"\|"paused","route":<GeoJSON LineString>,"speed_kmh":30}`; empty payload = stopped |
| `devices/<id>/telemetry` | device -> backend | no | `{"lat":52.52,"lon":13.405,"timestamp":"2026-12-31T10:00:00Z"}` |

Why retained commands: the broker keeps the latest command per device and
replays it to anyone who subscribes. A restarted simulator therefore gets
every device's current state immediately, with no polling. The backend
re-publishes all commands from the database whenever it (re)connects to the
broker, so the commands survive a Mosquitto restart too.

### Live updates (WebSocket)

The browser connects to `GET /ws` (through the Vite proxy: `/api/ws`).
Browsers can't set an `Authorization` header on a WebSocket, so the JWT is
sent as the first message instead:

| Direction | Message |
|---|---|
| browser -> server | `{"type":"auth","token":"<JWT>"}` (first message, within 10 s) |
| server -> browser | `{"type":"ready"}` - authenticated; the browser reloads its data |
| server -> browser | `{"type":"position","data":{"device_id","lat","lon","timestamp"}}` |
| server -> browser | `{"type":"device_updated","data":<device>}` - created, new route, start/pause/stop |
| server -> browser | `{"type":"device_deleted","data":{"device_id"}}` |

A missing or invalid token closes the connection with code 1008, and the
frontend signs the user out. Each user only receives events about their own
devices; every open tab of that user gets them, so tabs stay in sync. When
the connection drops, the frontend reconnects after 1 s, 2 s, 4 s ... (max
10 s). The server pings every 50 s and drops connections that stop
answering, or that fall too far behind on messages.

### Simulation details

The simulator drives a route to its end and back again (like a tractor
working a field) at 30 km/h, reporting its position every 2 seconds. A paused
device keeps reporting its (unchanged) position.

## Tools required to run the project

- Docker Desktop  -> https://www.docker.com/products/docker-desktop/
- Node.js (for the frontend dev server)
- Go 1.25+ (only to build/test outside Docker) -> https://go.dev/dl/

## Running it

```bash
docker compose up --build        # Postgres, Mosquitto, migrations, backend, simulator
cd frontend && npm install && npm run dev
```

Open the URL Vite prints (http://localhost:5173). The dev server forwards
`/api/*` to the backend on `localhost:8080`, so no CORS setup is needed. Set
`VITE_API_URL` to point the frontend at a different backend.

Then: register, add a device, keep it selected, draw its route with the line
tool on the map, and press Start.

## Tests

```bash
cd backend && go test ./...
cd simulator && go test ./...
```

## API so far

All `/devices` and `/geofences` routes require `Authorization: Bearer <token>`.

- `POST /auth/register` - { email, password } -> { token }
- `POST /auth/login` - { email, password } -> { token }
- `POST /devices` - { name } -> device
- `GET /devices` - list the authenticated user's devices (with route, simulation status and last known position)
- `GET /devices/{id}` - get one device
- `DELETE /devices/{id}` - delete a device (also stops its simulation)
- `PUT /devices/{id}/route` - { route: GeoJSON LineString } -> device
- `POST /devices/{id}/simulation` - { action: "start" | "pause" | "stop" } -> device
- `GET /ws` - WebSocket for live updates (see above; authenticates with its first message)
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
| 4 | Simulator + MQTT telemetry - done |
| 5 | Live tracking (WebSocket) - done |
| 6 | Geofence violation/alarm engine |
| 7 | Location history |
| 8 | Polish + Hetzner deploy |
