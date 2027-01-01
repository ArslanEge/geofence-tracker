-- +goose Up
-- Every position a device has reported, for drawing its past track.
-- devices.last_lat/last_lon still hold the latest one for quick lookups.
CREATE TABLE positions (
    id          BIGSERIAL PRIMARY KEY,
    device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    lat         DOUBLE PRECISION NOT NULL,
    lon         DOUBLE PRECISION NOT NULL,
    recorded_at TIMESTAMPTZ NOT NULL
);

-- Serves "one device, between two times" (the history API).
CREATE INDEX idx_positions_device_recorded ON positions(device_id, recorded_at);

-- +goose Down
DROP TABLE positions;
