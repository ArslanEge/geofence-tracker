-- name: InsertPosition :exec
INSERT INTO positions (device_id, lat, lon, recorded_at, speed_kmh)
VALUES ($1, $2, $3, $4, $5);

-- name: DeviceBelongsToUser :one
SELECT EXISTS (SELECT 1 FROM devices WHERE id = $1 AND user_id = $2);

-- name: ListPositions :many
-- Returns at most about $4 points between $2 and $3, evenly thinned out:
-- every n-th row is kept, where n = ceil(total rows / $4).
SELECT lat, lon, recorded_at, speed_kmh
FROM (
    SELECT lat, lon, recorded_at, speed_kmh,
           row_number() OVER (ORDER BY recorded_at) AS rn,
           count(*) OVER () AS total
    FROM positions
    WHERE device_id = $1 AND recorded_at BETWEEN $2 AND $3
) t
WHERE (rn - 1) % GREATEST(1, CEIL(total::float8 / $4)::bigint) = 0
ORDER BY recorded_at;
