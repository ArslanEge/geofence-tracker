// Code generated to match sqlc's output for queries/activity.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"time"

	"github.com/google/uuid"
)

// Entry is one thing a user did.
type Entry struct {
	ID          int64      `json:"id"`
	Action      string     `json:"action"`
	SubjectType string     `json:"subject_type"`
	SubjectID   *uuid.UUID `json:"subject_id"`
	SubjectName string     `json:"subject_name"`
	Detail      string     `json:"detail"`
	OccurredAt  time.Time  `json:"occurred_at"`
}
