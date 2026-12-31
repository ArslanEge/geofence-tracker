-- name: CreateGeofence :one
INSERT INTO geofences (user_id, name, area)
VALUES ($1, $2, ST_SetSRID(ST_GeomFromGeoJSON($3), 4326))
RETURNING id, user_id, name, ST_AsGeoJSON(area) AS area, created_at;

-- name: ListGeofencesByUser :many
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at
FROM geofences
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: GetGeofence :one
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at
FROM geofences
WHERE id = $1 AND user_id = $2;

-- name: DeleteGeofence :exec
DELETE FROM geofences
WHERE id = $1 AND user_id = $2;
