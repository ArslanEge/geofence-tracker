-- Every query that returns a device returns these columns (see
-- db/devices.sql.go, deviceColumns):
--   id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
--   last_lat, last_lon, last_seen_at, created_at,
--   kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
--   ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress

-- name: CreateDevice :one
INSERT INTO devices (user_id, name)
VALUES ($1, $2)
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at,
          kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
          ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress;

-- name: ListDevicesByUser :many
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at,
       kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
       ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress
FROM devices
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: ListAllDevices :many
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at,
       kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
       ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress
FROM devices;

-- name: GetDevice :one
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at,
       kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
       ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress
FROM devices
WHERE id = $1 AND user_id = $2;

-- name: DeleteDevice :exec
DELETE FROM devices
WHERE id = $1 AND user_id = $2;

-- name: SetDeviceRoute :one
UPDATE devices
SET route = ST_SetSRID(ST_GeomFromGeoJSON($3), 4326)
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at,
          kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
          ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress;

-- name: SetDeviceSimStatus :one
UPDATE devices
SET sim_status = $3, signal_lost_at = NULL
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at,
          kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
          ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress;

-- name: UpdateDeviceDetails :one
UPDATE devices
SET name = $3, kind = $4, working_width_m = $5, sim_speed_kmh = $6
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at,
          kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
          ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress;

-- name: PreviousFix :one
SELECT last_lat, last_lon, last_seen_at
FROM devices
WHERE id = $1
FOR UPDATE;

-- name: UpdateDevicePosition :one
WITH prev AS (
    SELECT signal_lost_at FROM devices WHERE id = $1
)
UPDATE devices d
SET last_lat = $2, last_lon = $3, last_seen_at = $4,
    last_speed_kmh = $5,
    last_heading_deg = COALESCE($6, d.last_heading_deg),
    signal_lost_at = NULL
FROM prev
WHERE d.id = $1
RETURNING d.user_id, d.name, d.sim_status, d.last_heading_deg,
          prev.signal_lost_at IS NOT NULL,
          ST_LineLocatePoint(d.route, ST_SetSRID(ST_MakePoint($3, $2), 4326));

-- name: MarkSignalLost :many
UPDATE devices
SET signal_lost_at = $1::timestamptz
WHERE sim_status = 'running'
  AND signal_lost_at IS NULL
  AND last_seen_at IS NOT NULL
  AND last_seen_at < $1::timestamptz - make_interval(secs => $2)
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at,
          kind, working_width_m, sim_speed_kmh, last_speed_kmh, last_heading_deg,
          ST_LineLocatePoint(route, ST_SetSRID(ST_MakePoint(last_lon, last_lat), 4326)) AS route_progress;
