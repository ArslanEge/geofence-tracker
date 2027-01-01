-- +goose Up
-- Phase 11: rules per field, more alert kinds, reviewing alerts.

-- Optional rules. NULL means the rule is off for that field.
ALTER TABLE geofences
    ADD COLUMN speed_limit_kmh DOUBLE PRECISION CHECK (speed_limit_kmh > 0),
    ADD COLUMN max_stay_minutes INTEGER CHECK (max_stay_minutes > 0);

-- Each rule fires at most once per visit.
ALTER TABLE geofence_visits
    ADD COLUMN speed_alerted BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN max_stay_alerted BOOLEAN NOT NULL DEFAULT false;

-- New kinds. A no-signal alert is about a machine, not a field, so the
-- field becomes optional. value holds the measured number: the speed in
-- km/h for "speed", minutes inside for "max_stay", seconds since the last
-- position for "no_signal".
ALTER TABLE alarms DROP CONSTRAINT alarms_kind_check;
ALTER TABLE alarms
    ADD CONSTRAINT alarms_kind_check
        CHECK (kind IN ('enter', 'exit', 'speed', 'max_stay', 'no_signal')),
    ALTER COLUMN geofence_id DROP NOT NULL,
    ADD COLUMN value DOUBLE PRECISION,
    ADD COLUMN reviewed_at TIMESTAMPTZ;

CREATE INDEX idx_alarms_user_unreviewed ON alarms(user_id) WHERE reviewed_at IS NULL;

-- Set when a no-signal alert is raised for a running machine, cleared by
-- its next position or a start/pause/stop, so the alert fires once per
-- outage.
ALTER TABLE devices ADD COLUMN signal_lost_at TIMESTAMPTZ;

-- +goose Down
ALTER TABLE devices DROP COLUMN signal_lost_at;
DROP INDEX idx_alarms_user_unreviewed;
DELETE FROM alarms WHERE kind NOT IN ('enter', 'exit');
ALTER TABLE alarms
    DROP COLUMN reviewed_at,
    DROP COLUMN value,
    ALTER COLUMN geofence_id SET NOT NULL,
    DROP CONSTRAINT alarms_kind_check;
ALTER TABLE alarms ADD CONSTRAINT alarms_kind_check CHECK (kind IN ('enter', 'exit'));
ALTER TABLE geofence_visits DROP COLUMN max_stay_alerted, DROP COLUMN speed_alerted;
ALTER TABLE geofences DROP COLUMN max_stay_minutes, DROP COLUMN speed_limit_kmh;
