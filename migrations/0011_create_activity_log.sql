-- +goose Up
-- Phase 11: what each user did and when (added a machine, drew a field,
-- started a simulation, reviewed an alert ...). Names are copied in, so an
-- entry still reads correctly after the machine or field is deleted.
CREATE TABLE activity_log (
    id           BIGSERIAL PRIMARY KEY,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action       TEXT NOT NULL,
    subject_type TEXT NOT NULL,
    subject_id   UUID,
    subject_name TEXT NOT NULL DEFAULT '',
    detail       TEXT NOT NULL DEFAULT '',
    occurred_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_activity_user_occurred ON activity_log(user_id, occurred_at DESC);

-- +goose Down
DROP TABLE activity_log;
