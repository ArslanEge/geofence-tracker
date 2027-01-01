-- name: CreateDevice :one
INSERT INTO devices (user_id, name)
VALUES ($1, $2)
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at;

-- name: ListDevicesByUser :many
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at
FROM devices
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: ListAllDevices :many
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at
FROM devices;

-- name: GetDevice :one
SELECT id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
       last_lat, last_lon, last_seen_at, created_at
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
          last_lat, last_lon, last_seen_at, created_at;

-- name: SetDeviceSimStatus :one
UPDATE devices
SET sim_status = $3
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, name, ST_AsGeoJSON(route) AS route, sim_status,
          last_lat, last_lon, last_seen_at, created_at;

-- name: UpdateDevicePosition :one
UPDATE devices
SET last_lat = $2, last_lon = $3, last_seen_at = $4
WHERE id = $1
RETURNING user_id, name;
