-- name: CreateDevice :one
INSERT INTO devices (user_id, name)
VALUES ($1, $2)
RETURNING id, user_id, name, created_at;

-- name: ListDevicesByUser :many
SELECT id, user_id, name, created_at
FROM devices
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: GetDevice :one
SELECT id, user_id, name, created_at
FROM devices
WHERE id = $1 AND user_id = $2;

-- name: DeleteDevice :exec
DELETE FROM devices
WHERE id = $1 AND user_id = $2;
