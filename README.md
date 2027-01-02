# GeoFence Tracker

Real-time vehicle tracking and geofencing platform. Draw fields on a map,
send (simulated) tractors along routes, and get an alarm the moment one
enters or leaves a field. Built to learn Go and to showcase as a portfolio
project.

## Features

- **Map editing**: draw geofences (polygons) and device routes (lines) on a
  MapLibre GL JS map with Terra Draw
- **Simulation**: start, pause and stop simulated GPS devices that drive
  their route back and forth, each at its own speed (set per machine,
  defaulting by kind: a tractor 12 km/h, a drone 35 km/h); a new speed
  reaches a running machine without restarting it, and a restarted
  simulator or backend picks every machine up where it was instead of at
  the start of its route
- **Live tracking**: device positions move on the map in real time over
  WebSocket, and every open tab stays in sync
- **Geofence alarms**: an alarm is raised when a device enters or leaves one
  of your geofences, shown instantly on the map and kept in an alarm list
- **Location history and replay**: every position is stored with its
  speed; replay any machine's track for the last 15 minutes up to 24 hours
  (API: up to 7 days)
- **Live metrics**: speed and heading from consecutive positions, progress
  along the route, and a "no signal" status for running machines that go
  quiet for 30 seconds
- **Field analytics**: field area in hectares, which machines are inside,
  every visit with its duration, hour-by-hour occupancy, a timeline of who
  was in which field, and how much of each field was worked (the track
  widened by the machine's working width, intersected with the field)
- **Field rules**: a speed limit and a maximum stay per field raise an alert
  once per visit; a machine that stops reporting raises a no-signal alert
- **Activity log**: records what each user did (machines, routes, fields,
  rules, starting and stopping the simulation)
- **Dashboard and reports**: one request returns the day's figures; the
  daily report is available as JSON or as a CSV download
- **In the web app**: each field has its own page with the worked area
  drawn on the map, its rules, busy hours and visits; every alert opens its
  machine; a machine's kind, working width and simulation speed are edited
  on its page, which also shows the field ground it worked today, on the map and in hectares; the daily report and the activity log have pages under Reports;
  a light and a dark theme, chosen in Settings (click the account in the
  sidebar)
- **Accounts**: sign-up and sign-in with JWT; every user only sees their own
  devices, geofences, alarms and history

## Tech stack

| Part | Technology |
|---|---|
| Backend | Go, chi (HTTP router), pgx (PostgreSQL driver), sqlc-style queries, gorilla/websocket, paho MQTT client |
| Database | PostgreSQL + PostGIS (geometry types, `ST_Contains`), goose migrations |
| Messaging | MQTT (Eclipse Mosquitto) between the backend and the devices |
| Simulator | Go, a standalone program that behaves like real GPS hardware |
| Frontend | React + TypeScript (Vite), MapLibre GL JS, Terra Draw |
| Serving | Caddy (static frontend + reverse proxy for the API and WebSocket) |
| Tooling | Docker Compose, GitHub Actions CI |

## Architecture

```
Browser --HTTP /api----> Caddy --> Backend --SQL--> PostgreSQL + PostGIS
        <-WebSocket /api/ws--         |  ^
                                      |  |
                      retained command|  |telemetry
                                      v  |
                                   Mosquitto (MQTT)
                                      |  ^
                                      v  |
                                   Simulator (or real GPS hardware)
```

1. In the frontend the user opens a machine, draws its route on that
   machine's map with the line tool and presses Start / Pause / Stop.
2. The backend stores the route and the desired simulation state in Postgres
   (the source of truth) and mirrors it to MQTT as a **retained** command.
3. The simulator follows the commands and publishes each device's position.
4. For every position the backend, in one database transaction, updates the
   device's latest position, appends it to the history and checks the
   geofences for alarms. It then pushes the position and any alarms over
   WebSocket to the owner's open browser tabs.

The simulator never touches the database - it only speaks MQTT, exactly like
a real tracker would, so it can be swapped for real hardware without changing
the backend.

The backend is a modular monolith; each package under `backend/internal/`
owns one area:

| Package | Responsibility |
|---|---|
| `auth` | sign-up, sign-in, JWT, auth middleware |
| `devices` | device CRUD, routes, start/pause/stop |
| `geofence` | geofence CRUD (PostGIS polygons) |
| `telemetry` | MQTT subscriber; processes each position in one transaction |
| `geo` | distance, heading and speed between two positions |
| `alarms` | visits, enter/exit and rule alerts, the no-signal watcher |
| `fieldstats` | coverage, visits per field, hourly occupancy, timeline |
| `reports` | dashboard summary, daily report (JSON and CSV) |
| `activity` | the activity log |
| `history` | stored positions, track API |
| `timerange` | the `since`/`until` parameters of the statistics endpoints |
| `realtime` | WebSocket hub that pushes events to the browser |
| `simcontrol` | retained MQTT commands for the simulator |
| `broker` | the shared MQTT connection |
| `seed` | the demo farm created on the first start |
| `server`, `config` | HTTP routing and environment configuration |

## Running it

You need Docker Desktop. Node.js is only needed for the frontend dev server.

```bash
cp .env.example .env      # then set JWT_SECRET (e.g. openssl rand -hex 32)
docker compose up --build
```

Open **http://localhost:3000** and sign in with the demo account
**demo@geofence.test** / **demo1234**. The demo farm is already there and
three of its machines are driving (see [Demo data](#demo-data)).

To start from scratch instead, register a new account, add a machine, draw
its route on the machine's page, draw a field the route passes through and press Start. The
machine moves along its route and an alert pops up when it enters and
leaves the field.

### Demo data

On its first start the backend creates a demo account with a small farm
(`backend/internal/seed`). It runs once: if the account already exists,
nothing is touched. `docker compose down -v` deletes the database, and the
next start seeds a fresh farm.

| Machine | Kind | Left in state | Its history |
|---|---|---|---|
| Tractor 1 | tractor | working | works North field; broke its 15 km/h limit yesterday |
| Harvester 2 | harvester | working | works the orchard slowly |
| Sprayer 3 | sprayer | paused | sprays South field, paused in the middle of it |
| Seeder 4 | seeder | stopped | seeded yesterday, parked in the yard |
| Drone 5 | drone | working | flies over three fields; lost its signal for four minutes yesterday |
| Mower 6 | mower | stopped | stayed in River meadow longer than its 30 minutes, lost its signal, then was stopped |
| Tractor 7 | tractor | stopped | new: no route, never reported |

Five fields, three of them with rules: North field (15 km/h, 2 hours),
Orchard (10 km/h) and River meadow (30 minutes), plus a Yard. The history
covers yesterday and the last two hours, and the activity log shows the
farm being set up. "No signal" is a live state, so no machine starts in it:
stop the simulator and the running machines show it after 30 seconds.

The history is not written into the tables directly. Every position goes
through the same code as a real MQTT message, so speeds, field visits,
coverage and alerts come from the app's own rules. Seeding takes a few
seconds.

### Frontend development

For hot reload while working on the frontend, keep the stack running and
start the Vite dev server:

```bash
cd frontend && npm install && npm run dev
```

Open http://localhost:5173. Vite forwards `/api/*` (including the
WebSocket) to the backend on `localhost:8080`, so no CORS setup is needed.
Set `VITE_API_URL` to point the frontend at a different backend.

### Configuration (`.env`)

| Variable | Default | Meaning |
|---|---|---|
| `JWT_SECRET` | none, required | Signs login tokens; the stack refuses to start without it |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | `geofence` | Database credentials |
| `SEED_DEMO` | `true` | Set to `false` to start without the demo farm |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | `demo@geofence.test` / `demo1234` | The demo account |

## Tests

```bash
cd backend && go test ./...
cd simulator && go test ./...
```

Unit tests cover the alarm enter/exit logic and the field rules, speed and
heading, machine status, visit and hourly summaries, the report and its CSV
format, time-range parsing, route and rule validation, the simulator
commands, the WebSocket hub and handler (auth, per-user delivery, dropping
slow clients) and the simulator's geometry (distances, positions along a
route).

## API

All routes except `/auth/*`, `/health` and `/ws` require
`Authorization: Bearer <token>`. Through Caddy or Vite they are under `/api`.

| Method and path | Body / query | Returns |
|---|---|---|
| `POST /auth/register` | `{ email, password }` | `{ token }` |
| `POST /auth/login` | `{ email, password }` | `{ token }` |
| `POST /devices` | `{ name }` | device |
| `GET /devices` | | the user's devices, with route, simulation status, last position, speed, heading, route progress and status (`working`, `paused`, `stopped`, `no_signal`) |
| `GET /devices/{id}` | | device |
| `PATCH /devices/{id}` | `{ name?, kind?, working_width_m?, sim_speed_kmh? }` | device |
| `DELETE /devices/{id}` | | 204; also stops its simulation |
| `PUT /devices/{id}/route` | `{ route: GeoJSON LineString }` | device |
| `POST /devices/{id}/simulation` | `{ action: "start" \| "pause" \| "stop" }` | device |
| `GET /devices/{id}/history` | `?from=&to=` (RFC 3339; default: last hour; max 7 days) | `{ device_id, from, to, points: [{ lat, lon, timestamp, speed_kmh }] }`, thinned to about 2000 points |
| `GET /devices/{id}/coverage` | `?since=&until=` | the field ground the machine worked: hectares and the area as GeoJSON (its track widened by its working width, cut to the fields) |
| `POST /geofences` | `{ name, area: GeoJSON Polygon }` | geofence |
| `GET /geofences` | | the user's geofences, with rules, area in hectares and machines inside |
| `GET /geofences/{id}` | | geofence |
| `DELETE /geofences/{id}` | | 204; also deletes its alarms |
| `PUT /geofences/{id}/rules` | `{ speed_limit_kmh, max_stay_minutes }` (null turns a rule off) | geofence |
| `GET /geofences/coverage` | `?since=&until=` | hectares worked per field |
| `GET /geofences/{id}/coverage` | `?since=&until=` | hectares worked and the worked area as GeoJSON |
| `GET /geofences/{id}/activity` | `?since=&until=` | visits, time inside per machine, machine minutes per hour |
| `GET /timeline` | `?since=&until=` | visits grouped by machine |
| `GET /alarms` | `?kind=&device_id=&geofence_id=&limit=` (default 50, max 200) | newest alarms first |
| `GET /dashboard` | `?since=&until=` | machines by status, alerts by kind and hour, distance per machine, fields and hectares worked |
| `GET /reports/daily` | `?since=&until=&format=json\|csv` | per machine: distance, moving time, average and top speed, time in fields, alerts |
| `GET /activity` | `?limit=&before=` | the user's activity log, newest first |
| `GET /ws` | | WebSocket for live updates (see below) |

`since` and `until` are RFC 3339 times. `until` defaults to now and `since`
to the start of that UTC day; the frontend sends its own local midnight, so
"today" is the user's day. A range can be at most 31 days.

### Live updates (WebSocket)

Browsers can't set an `Authorization` header on a WebSocket, so the JWT is
sent as the first message instead:

| Direction | Message |
|---|---|
| browser -> server | `{"type":"auth","token":"<JWT>"}` (first message, within 10 s) |
| server -> browser | `{"type":"ready"}` - authenticated; the browser reloads its data |
| server -> browser | `{"type":"position","data":{"device_id","lat","lon","timestamp","speed_kmh","heading_deg","status","route_progress"}}` |
| server -> browser | `{"type":"device_updated","data":<device>}` - created, edited, new route, start/pause/stop, signal lost |
| server -> browser | `{"type":"device_deleted","data":{"device_id"}}` |
| server -> browser | `{"type":"alarm","data":<alarm>}` - a new alert |

A missing or invalid token closes the connection with code 1008, and the
frontend signs the user out. Each user only receives events about their own
devices; every open tab of that user gets them. When the connection drops,
the frontend reconnects after 1 s, 2 s, 4 s ... (max 10 s). The server pings
every 50 s and drops connections that stop answering, or that fall too far
behind on messages.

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

## How alarms work

Every field of a user applies to all of that user's machines. Each stay of
a machine in a field is a row in `geofence_visits`; a visit without
`exited_at` means the machine is inside right now. For every new position
the backend asks PostGIS which fields contain the point (`ST_Contains`,
using a GIST index) and compares the answer with the open visits: a field
that is new in the answer opens a visit and raises an **enter**, one that
disappeared closes its visit and raises an **exit**. So a machine that stays
inside a field raises one alarm, not one per position.

While a visit is open, the field's rules are checked on every position: a
**speed** alert when the machine is faster than the field's speed limit,
and a **max_stay** alert when it has been inside longer than allowed. Each
fires at most once per visit. The speed comes from the distance and time
between the machine's last two positions (`internal/geo`).

A missing message can't trigger anything, so a watcher checks every 10
seconds for running machines that have not reported for 30 seconds and
raises a **no_signal** alert, once per outage.

Time without reports is never counted as time in a field. The same watcher
closes the open visits of every machine that has been quiet for 30 seconds
(running, paused or stopped), at its last position, so reports, busy hours
and stay alerts stop counting there. When the machine reports again after
the gap, a visit in the field it is in starts without an **enter** alert:
it came back on air, it did not cross the edge.

Positions are processed concurrently, one goroutine per MQTT message. The
transaction that handles a position starts by reading the device's previous
position with `FOR UPDATE`, which locks the device's row until the
transaction commits. Two positions of the same device are therefore always
evaluated one after the other, so the same crossing can't raise two alarms.

## How coverage works

A machine's positions in the time range are joined into lines, split
wherever it was silent for more than 2 minutes or jumped faster than 150
km/h, so no line is drawn across ground it never drove. Each line is widened
by half the machine's working width on each side (`ST_Buffer` on geography,
in metres), all of them are merged, and the result is intersected with each
field. The worked share is that area over the field's area, both measured
on the earth's surface.

## Phases

| Phase | Content |
|---|---|
| 0 | Technology decisions |
| 1 | Project skeleton |
| 2 | Auth (sign-up/sign-in, JWT) |
| 3 | Device + geofence CRUD, map + polygon/route drawing |
| 4 | Simulator + MQTT telemetry |
| 5 | Live tracking (WebSocket) |
| 6 | Geofence enter/exit alarm engine |
| 7 | Location history |
| 8 | Production build (Caddy), configuration via `.env`, graceful shutdown |
| 9 | Live metrics: speed, heading, route progress, no-signal status, machine kind and working width, dashboard |
| 10 | Field analytics: visits, area, coverage, hourly occupancy, timeline |
| 11 | Field rules (speed limit, maximum stay), no-signal alerts, activity log |
| 12 | Reports: speed in the history, daily report as JSON and CSV |
| 13 | Demo data: a seeded farm covering every machine state and alert kind |
| 14 | Simulation speed per machine; alert reviews removed |
