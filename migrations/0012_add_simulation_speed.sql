-- +goose Up
-- How fast the simulator drives each machine along its route. It used to
-- be 30 km/h for every machine, which is too fast for farm work and broke
-- every field's speed limit. Existing machines get a speed that fits
-- their kind.
ALTER TABLE devices
    ADD COLUMN sim_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 15
        CHECK (sim_speed_kmh >= 1 AND sim_speed_kmh <= 120);

UPDATE devices SET sim_speed_kmh = CASE kind
    WHEN 'tractor'   THEN 12
    WHEN 'harvester' THEN 8
    WHEN 'sprayer'   THEN 14
    WHEN 'seeder'    THEN 10
    WHEN 'mower'     THEN 9
    WHEN 'drone'     THEN 35
    ELSE 15
END;

-- +goose Down
ALTER TABLE devices DROP COLUMN sim_speed_kmh;
