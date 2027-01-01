-- name: InsertActivity :exec
INSERT INTO activity_log (user_id, action, subject_type, subject_id, subject_name, detail)
VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListActivity :many
SELECT id, action, subject_type, subject_id, subject_name, detail, occurred_at
FROM activity_log
WHERE user_id = $1
  AND ($2::timestamptz IS NULL OR occurred_at < $2)
ORDER BY occurred_at DESC, id DESC
LIMIT $3;
