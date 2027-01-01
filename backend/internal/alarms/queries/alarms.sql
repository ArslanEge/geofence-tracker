-- name: GeofencesContainingPoint :many
-- $2 is the longitude, $3 the latitude (ST_MakePoint takes x, y).
SELECT id, name
FROM geofences
WHERE user_id = $1
  AND ST_Contains(area, ST_SetSRID(ST_MakePoint($2, $3), 4326));

-- name: ListDeviceGeofenceState :many
SELECT g.id, g.name
FROM device_geofence_state s
JOIN geofences g ON g.id = s.geofence_id
WHERE s.device_id = $1;

-- name: EnterGeofence :exec
INSERT INTO device_geofence_state (device_id, geofence_id, entered_at)
VALUES ($1, $2, $3)
ON CONFLICT DO NOTHING;

-- name: ExitGeofence :exec
DELETE FROM device_geofence_state
WHERE device_id = $1 AND geofence_id = $2;

-- name: CreateAlarm :one
INSERT INTO alarms (user_id, device_id, geofence_id, kind, lat, lon, occurred_at)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING id, user_id, device_id, geofence_id, kind, lat, lon, occurred_at;

-- name: ListAlarmsByUser :many
SELECT a.id, a.user_id, a.device_id, d.name AS device_name,
       a.geofence_id, g.name AS geofence_name,
       a.kind, a.lat, a.lon, a.occurred_at
FROM alarms a
JOIN devices d ON d.id = a.device_id
JOIN geofences g ON g.id = a.geofence_id
WHERE a.user_id = $1
ORDER BY a.occurred_at DESC
LIMIT $2;
