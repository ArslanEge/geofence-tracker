-- +goose Up
-- Phase 10: one row per stay of a machine in a field, from the moment it
-- entered until it left. An open visit (exited_at IS NULL) means the machine
-- is inside right now, so this table replaces device_geofence_state.
CREATE TABLE geofence_visits (
    id          BIGSERIAL PRIMARY KEY,
    device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    geofence_id UUID NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    entered_at  TIMESTAMPTZ NOT NULL,
    exited_at   TIMESTAMPTZ,
    CHECK (exited_at IS NULL OR exited_at >= entered_at)
);

-- A machine can only be inside a given field once at a time.
CREATE UNIQUE INDEX idx_visits_one_open
    ON geofence_visits(device_id, geofence_id) WHERE exited_at IS NULL;
CREATE INDEX idx_visits_geofence_entered ON geofence_visits(geofence_id, entered_at);
CREATE INDEX idx_visits_device_entered ON geofence_visits(device_id, entered_at);

-- Machines that are inside a field right now keep their visit.
INSERT INTO geofence_visits (device_id, geofence_id, entered_at)
SELECT device_id, geofence_id, entered_at FROM device_geofence_state;

DROP TABLE device_geofence_state;

-- +goose Down
CREATE TABLE device_geofence_state (
    device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    geofence_id UUID NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    entered_at  TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (device_id, geofence_id)
);

INSERT INTO device_geofence_state (device_id, geofence_id, entered_at)
SELECT device_id, geofence_id, entered_at FROM geofence_visits WHERE exited_at IS NULL;

DROP TABLE geofence_visits;
