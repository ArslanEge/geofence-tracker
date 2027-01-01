-- +goose Up
-- Which geofences each device is inside right now. The alarm engine compares
-- every new position against this to detect transitions (enter/exit), so it
-- raises one alarm per crossing instead of one per position.
CREATE TABLE device_geofence_state (
    device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    geofence_id UUID NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    entered_at  TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (device_id, geofence_id)
);

-- One row per geofence crossing.
CREATE TABLE alarms (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    device_id   UUID NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
    geofence_id UUID NOT NULL REFERENCES geofences(id) ON DELETE CASCADE,
    kind        TEXT NOT NULL CHECK (kind IN ('enter', 'exit')),
    lat         DOUBLE PRECISION NOT NULL,
    lon         DOUBLE PRECISION NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_alarms_user_occurred ON alarms(user_id, occurred_at DESC);

-- +goose Down
DROP TABLE alarms;
DROP TABLE device_geofence_state;
