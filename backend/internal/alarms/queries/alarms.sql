-- name: GeofencesContainingPoint :many
-- $2 is the longitude, $3 the latitude (ST_MakePoint takes x, y).
SELECT id, name, speed_limit_kmh, max_stay_minutes
FROM geofences
WHERE user_id = $1
  AND ST_Contains(area, ST_SetSRID(ST_MakePoint($2, $3), 4326));

-- name: ListOpenVisits :many
SELECT v.id, g.id, g.name, g.speed_limit_kmh, g.max_stay_minutes,
       v.entered_at, v.speed_alerted, v.max_stay_alerted
FROM geofence_visits v
JOIN geofences g ON g.id = v.geofence_id
WHERE v.device_id = $1 AND v.exited_at IS NULL;

-- name: StartVisit :one
INSERT INTO geofence_visits (device_id, geofence_id, entered_at)
VALUES ($1, $2, $3)
RETURNING id;

-- name: EndVisit :exec
UPDATE geofence_visits
SET exited_at = GREATEST($2, entered_at)
WHERE id = $1;

-- name: MarkVisitSpeedAlerted :exec
UPDATE geofence_visits SET speed_alerted = true WHERE id = $1;

-- name: MarkVisitMaxStayAlerted :exec
UPDATE geofence_visits SET max_stay_alerted = true WHERE id = $1;

-- name: CreateAlarm :one
INSERT INTO alarms (user_id, device_id, geofence_id, kind, value, lat, lon, occurred_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id, user_id, device_id, geofence_id, kind, value, lat, lon, occurred_at, reviewed_at;

-- name: ListAlarms :many
-- Every filter is optional: NULL means "any".
SELECT a.id, a.user_id, a.device_id, d.name AS device_name,
       a.geofence_id, g.name AS geofence_name,
       a.kind, a.value, a.lat, a.lon, a.occurred_at, a.reviewed_at
FROM alarms a
JOIN devices d ON d.id = a.device_id
LEFT JOIN geofences g ON g.id = a.geofence_id
WHERE a.user_id = $1
  AND ($2::text IS NULL OR a.kind = $2)
  AND ($3::boolean IS NULL OR (a.reviewed_at IS NOT NULL) = $3)
  AND ($4::uuid IS NULL OR a.device_id = $4)
  AND ($5::uuid IS NULL OR a.geofence_id = $5)
ORDER BY a.occurred_at DESC
LIMIT $6;

-- name: ReviewAlarm :one
WITH reviewed AS (
    UPDATE alarms
    SET reviewed_at = COALESCE(reviewed_at, $3)
    WHERE id = $1 AND user_id = $2
    RETURNING *
)
SELECT r.id, r.user_id, r.device_id, d.name AS device_name,
       r.geofence_id, g.name AS geofence_name,
       r.kind, r.value, r.lat, r.lon, r.occurred_at, r.reviewed_at
FROM reviewed r
JOIN devices d ON d.id = r.device_id
LEFT JOIN geofences g ON g.id = r.geofence_id;

-- name: ReviewAllAlarms :many
UPDATE alarms
SET reviewed_at = $2
WHERE user_id = $1 AND reviewed_at IS NULL
RETURNING id;

-- name: CountUnreviewedAlarms :one
SELECT count(*) FROM alarms WHERE user_id = $1 AND reviewed_at IS NULL;
