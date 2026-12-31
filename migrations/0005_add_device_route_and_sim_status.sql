-- +goose Up
-- route: the path a simulated device drives along, drawn by the user on the
-- map. NULL until a route has been drawn for the device.
-- sim_status: the desired simulation state. The backend is the source of
-- truth for it and mirrors it to the simulator as a retained MQTT command.
ALTER TABLE devices
    ADD COLUMN route GEOMETRY(LINESTRING, 4326),
    ADD COLUMN sim_status TEXT NOT NULL DEFAULT 'stopped'
        CHECK (sim_status IN ('stopped', 'running', 'paused'));

-- +goose Down
ALTER TABLE devices
    DROP COLUMN sim_status,
    DROP COLUMN route;
