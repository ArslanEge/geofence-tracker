-- +goose Up
-- Alerts are no longer marked as reviewed: with a simulation raising alerts
-- all the time, the "not reviewed" count said nothing. The activity log
-- entries about reviewing go with it.
DROP INDEX IF EXISTS idx_alarms_user_unreviewed;
ALTER TABLE alarms DROP COLUMN reviewed_at;
DELETE FROM activity_log WHERE action IN ('alert_reviewed', 'alerts_reviewed');

-- +goose Down
ALTER TABLE alarms ADD COLUMN reviewed_at TIMESTAMPTZ;
CREATE INDEX idx_alarms_user_unreviewed ON alarms(user_id) WHERE reviewed_at IS NULL;
