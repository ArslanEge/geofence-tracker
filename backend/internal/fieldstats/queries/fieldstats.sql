-- The worked area: every machine's track in the time range, widened by its
-- working width. A track is split into runs wherever the machine was
-- silent for more than 2 minutes or jumped faster than 150 km/h (e.g. the
-- simulator restarting at the first point of its route), so no straight
-- line is drawn across ground that was never driven.
--
-- Shapes are repaired one by one (ST_MakeValid, keeping only their area
-- with ST_CollectionExtract) and merged and cut on a 1e-7 degree grid
-- (about 1 cm): a hand-drawn field that crosses itself or has a spike, or a
-- strip that turns back on itself, otherwise makes GEOS stop with a
-- TopologyException.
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
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(ST_Buffer(t.line::geography, d.working_width_m / 2)::geometry), 3), 1e-7) AS geom
    FROM tracks t
    JOIN devices d ON d.id = t.device_id
),
cut AS (
    SELECT f.id, f.area, f.created_at,
           ST_CollectionExtract(ST_Intersection(ST_CollectionExtract(ST_MakeValid(f.area), 3), w.geom, 1e-7), 3) AS geom
    FROM geofences f
    CROSS JOIN worked w
    WHERE f.user_id = $1 AND ($4::uuid IS NULL OR f.id = $4)
)
SELECT c.id,
       ST_Area(c.area::geography) / 10000 AS area_ha,
       COALESCE(ST_Area(c.geom::geography), 0) / 10000 AS worked_ha,
       CASE WHEN $5 THEN ST_AsGeoJSON(c.geom, 7) END AS worked_area
FROM cut c
ORDER BY c.created_at DESC;

-- The part of the user's fields one machine worked in the time range: its
-- track, split into runs like FieldCoverage, widened by its working width,
-- merged into one shape and cut to the fields. Driving between fields is
-- not worked ground, so it is left out. No row when the machine is not the
-- user's.
--
-- name: MachineCoverage :one
WITH machine AS (
    SELECT id, working_width_m FROM devices WHERE id = $2 AND user_id = $1
),
pts AS (
    SELECT p.lat, p.lon, p.recorded_at,
           CASE WHEN p.recorded_at - lag(p.recorded_at) OVER (ORDER BY p.recorded_at) > interval '2 minutes'
                  OR COALESCE(p.speed_kmh, 0) > 150
                THEN 1 ELSE 0 END AS new_run
    FROM positions p
    JOIN machine m ON m.id = p.device_id
    WHERE p.recorded_at >= $3 AND p.recorded_at < $4
),
runs AS (
    SELECT lat, lon, recorded_at, sum(new_run) OVER (ORDER BY recorded_at) AS run
    FROM pts
),
tracks AS (
    SELECT ST_MakeLine(ST_SetSRID(ST_MakePoint(lon, lat), 4326) ORDER BY recorded_at) AS line
    FROM runs
    GROUP BY run
    HAVING count(*) >= 2
),
worked AS (
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(ST_Buffer(t.line::geography, m.working_width_m / 2)::geometry), 3), 1e-7) AS geom
    FROM tracks t
    CROSS JOIN machine m
),
fields AS (
    SELECT ST_Union(ST_CollectionExtract(ST_MakeValid(area), 3), 1e-7) AS geom FROM geofences WHERE user_id = $1
),
inside AS (
    SELECT ST_CollectionExtract(ST_Intersection(f.geom, w.geom, 1e-7), 3) AS geom
    FROM worked w
    CROSS JOIN fields f
)
SELECT COALESCE(ST_Area(i.geom::geography), 0) / 10000 AS worked_ha,
       ST_AsGeoJSON(i.geom, 7) AS worked_area
FROM machine m
CROSS JOIN inside i;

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
