-- The worked area: every machine's track in the time range, widened by its
-- working width. A track is split into runs wherever the machine was
-- silent for more than 2 minutes or jumped faster than 150 km/h (e.g. the
-- simulator restarting at the first point of its route), so no straight
-- line is drawn across ground that was never driven.
--
-- name: FieldCoverage :many
WITH pts AS (
    SELECT p.device_id, p.lat, p.lon, p.recorded_at,
           CASE WHEN p.recorded_at - lag(p.recorded_at) OVER w > interval '2 minutes'
                  OR COALESCE(p.speed_kmh, 0) > 150
                THEN 1 ELSE 0 END AS new_run
    FROM positions p
    JOIN devices d ON d.id = p.device_id
    WHERE d.user_id = $1 AND p.recorded_at >= $2 AND p.recorded_at < $3
    WINDOW w AS (PARTITION BY p.device_id ORDER BY p.recorded_at)
),
runs AS (
    SELECT device_id, lat, lon, recorded_at,
           sum(new_run) OVER (PARTITION BY device_id ORDER BY recorded_at) AS run
    FROM pts
),
tracks AS (
    SELECT device_id,
           ST_MakeLine(ST_SetSRID(ST_MakePoint(lon, lat), 4326) ORDER BY recorded_at) AS line
    FROM runs
    GROUP BY device_id, run
    HAVING count(*) >= 2
),
worked AS (
    SELECT ST_MakeValid(ST_Union(ST_Buffer(t.line::geography, d.working_width_m / 2)::geometry)) AS geom
    FROM tracks t
    JOIN devices d ON d.id = t.device_id
)
SELECT f.id,
       ST_Area(f.area::geography) / 10000 AS area_ha,
       COALESCE(ST_Area(ST_Intersection(f.area, w.geom)::geography), 0) / 10000 AS worked_ha,
       CASE WHEN $5 THEN ST_AsGeoJSON(ST_Intersection(f.area, w.geom), 7) END AS worked_area
FROM geofences f
CROSS JOIN worked w
WHERE f.user_id = $1 AND ($4::uuid IS NULL OR f.id = $4)
ORDER BY f.created_at DESC;

-- name: ListVisits :many
-- The visits that overlap [$2, $3). Open visits (exited_at IS NULL) are
-- still going on.
SELECT v.device_id, d.name, v.geofence_id, g.name, v.entered_at, v.exited_at
FROM geofence_visits v
JOIN devices d ON d.id = v.device_id
JOIN geofences g ON g.id = v.geofence_id
WHERE d.user_id = $1
  AND v.entered_at < $3
  AND (v.exited_at IS NULL OR v.exited_at > $2)
  AND ($4::uuid IS NULL OR v.geofence_id = $4)
ORDER BY v.entered_at;

-- name: GeofenceExists :one
SELECT EXISTS (SELECT 1 FROM geofences WHERE id = $1 AND user_id = $2);
