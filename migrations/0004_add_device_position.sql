-- +goose Up
ALTER TABLE devices
    ADD COLUMN last_lat DOUBLE PRECISION,
    ADD COLUMN last_lon DOUBLE PRECISION,
    ADD COLUMN last_seen_at TIMESTAMPTZ;

-- +goose Down
ALTER TABLE devices
    DROP COLUMN last_lat,
    DROP COLUMN last_lon,
    DROP COLUMN last_seen_at;
