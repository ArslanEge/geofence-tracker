// Code generated to match sqlc's output for queries/devices.sql.
// Once the Go toolchain and the sqlc CLI are installed, this file can be
// regenerated automatically by running `sqlc generate` from backend/.
package db

import (
	"context"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Queries struct {
	pool *pgxpool.Pool
}

func New(pool *pgxpool.Pool) *Queries {
	return &Queries{pool: pool}
}

const createDevice = `
INSERT INTO devices (user_id, name)
VALUES ($1, $2)
RETURNING id, user_id, name, created_at
`

func (q *Queries) CreateDevice(ctx context.Context, userID uuid.UUID, name string) (Device, error) {
	row := q.pool.QueryRow(ctx, createDevice, userID, name)

	var d Device
	err := row.Scan(&d.ID, &d.UserID, &d.Name, &d.CreatedAt)
	return d, err
}

const listDevicesByUser = `
SELECT id, user_id, name, created_at
FROM devices
WHERE user_id = $1
ORDER BY created_at DESC
`

func (q *Queries) ListDevicesByUser(ctx context.Context, userID uuid.UUID) ([]Device, error) {
	rows, err := q.pool.Query(ctx, listDevicesByUser, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var devices []Device
	for rows.Next() {
		var d Device
		if err := rows.Scan(&d.ID, &d.UserID, &d.Name, &d.CreatedAt); err != nil {
			return nil, err
		}
		devices = append(devices, d)
	}
	return devices, rows.Err()
}

const getDevice = `
SELECT id, user_id, name, created_at
FROM devices
WHERE id = $1 AND user_id = $2
`

func (q *Queries) GetDevice(ctx context.Context, id, userID uuid.UUID) (Device, error) {
	row := q.pool.QueryRow(ctx, getDevice, id, userID)

	var d Device
	err := row.Scan(&d.ID, &d.UserID, &d.Name, &d.CreatedAt)
	return d, err
}

const deleteDevice = `
DELETE FROM devices
WHERE id = $1 AND user_id = $2
`

func (q *Queries) DeleteDevice(ctx context.Context, id, userID uuid.UUID) error {
	tag, err := q.pool.Exec(ctx, deleteDevice, id, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}
	return nil
}
