-- +goose Up
-- Phase 9: live metrics.
--   kind            what the machine is, shown as a label in the UI
--   working_width_m the width it covers while driving; used to work out
--                   how much of a field it has worked (see fieldstats)
--   last_speed_kmh  speed between its last two positions
--   last_heading_deg direction of travel between them, 0 = north, clockwise
ALTER TABLE devices
    ADD COLUMN kind TEXT NOT NULL DEFAULT 'other'
        CHECK (kind IN ('tractor', 'harvester', 'sprayer', 'seeder', 'mower', 'drone', 'other')),
    ADD COLUMN working_width_m DOUBLE PRECISION NOT NULL DEFAULT 6
        CHECK (working_width_m > 0 AND working_width_m <= 60),
    ADD COLUMN last_speed_kmh DOUBLE PRECISION,
    ADD COLUMN last_heading_deg DOUBLE PRECISION;

-- Speed at every stored position, for replay and the speed rule. NULL when
-- it could not be worked out (first position, or after a long gap).
ALTER TABLE positions ADD COLUMN speed_kmh DOUBLE PRECISION;

-- +goose Down
ALTER TABLE positions DROP COLUMN speed_kmh;
ALTER TABLE devices
    DROP COLUMN last_heading_deg,
    DROP COLUMN last_speed_kmh,
    DROP COLUMN working_width_m,
    DROP COLUMN kind;
