-- Every query that returns a geofence returns these columns (see
-- db/geofences.sql.go, geofenceColumns):
--   id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
--   speed_limit_kmh, max_stay_minutes,
--   ST_Area(area::geography) / 10000 AS area_ha,
--   (SELECT count(*) FROM geofence_visits v
--     WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside

-- name: CreateGeofence :one
INSERT INTO geofences (user_id, name, area)
VALUES ($1, $2, ST_SetSRID(ST_GeomFromGeoJSON($3), 4326))
RETURNING id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
          speed_limit_kmh, max_stay_minutes,
          ST_Area(area::geography) / 10000 AS area_ha,
          (SELECT count(*) FROM geofence_visits v
            WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside;

-- name: ListGeofencesByUser :many
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
       speed_limit_kmh, max_stay_minutes,
       ST_Area(area::geography) / 10000 AS area_ha,
       (SELECT count(*) FROM geofence_visits v
         WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside
FROM geofences
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: GetGeofence :one
SELECT id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
       speed_limit_kmh, max_stay_minutes,
       ST_Area(area::geography) / 10000 AS area_ha,
       (SELECT count(*) FROM geofence_visits v
         WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside
FROM geofences
WHERE id = $1 AND user_id = $2;

-- name: SetGeofenceRules :one
UPDATE geofences
SET speed_limit_kmh = $3, max_stay_minutes = $4
WHERE id = $1 AND user_id = $2
RETURNING id, user_id, name, ST_AsGeoJSON(area) AS area, created_at,
          speed_limit_kmh, max_stay_minutes,
          ST_Area(area::geography) / 10000 AS area_ha,
          (SELECT count(*) FROM geofence_visits v
            WHERE v.geofence_id = geofences.id AND v.exited_at IS NULL) AS machines_inside;

-- name: DeleteGeofence :exec
DELETE FROM geofences
WHERE id = $1 AND user_id = $2;
