// Code generated to match sqlc's output for queries/activity.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"
	"time"

	"github.com/google/uuid"
)

const insertActivity = `
INSERT INTO activity_log (user_id, action, subject_type, subject_id, subject_name, detail)
VALUES ($1, $2, $3, $4, $5, $6)
`

type InsertActivityParams struct {
	UserID      uuid.UUID
	Action      string
	SubjectType string
	SubjectID   *uuid.UUID
	SubjectName string
	Detail      string
}

func (q *Queries) InsertActivity(ctx context.Context, p InsertActivityParams) error {
	_, err := q.db.Exec(ctx, insertActivity, p.UserID, p.Action, p.SubjectType, p.SubjectID, p.SubjectName, p.Detail)
	return err
}

const listActivity = `
SELECT id, action, subject_type, subject_id, subject_name, detail, occurred_at
FROM activity_log
WHERE user_id = $1
  AND ($2::timestamptz IS NULL OR occurred_at < $2)
ORDER BY occurred_at DESC, id DESC
LIMIT $3
`

// ListActivity returns the user's newest entries. before, when set, pages
// back through older entries.
func (q *Queries) ListActivity(ctx context.Context, userID uuid.UUID, before *time.Time, limit int) ([]Entry, error) {
	rows, err := q.db.Query(ctx, listActivity, userID, before, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	entries := []Entry{}
	for rows.Next() {
		var e Entry
		if err := rows.Scan(&e.ID, &e.Action, &e.SubjectType, &e.SubjectID, &e.SubjectName, &e.Detail, &e.OccurredAt); err != nil {
			return nil, err
		}
		entries = append(entries, e)
	}
	return entries, rows.Err()
}
