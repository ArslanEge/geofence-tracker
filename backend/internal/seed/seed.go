// Package seed fills an empty installation with a demo farm, so the app
// has something to show the moment it starts: a demo account, five fields
// with rules, seven machines in every state the app knows, yesterday's and
// today's work, the alerts that work produced, and an activity log.
//
// The history is not written into the tables directly. Every synthetic
// position goes through telemetry.Ingest, the same code path a real MQTT
// message takes, so speeds, field visits, coverage and alerts are computed
// by the app's own rules rather than made up.
//
// Seeding runs once: if the demo account already exists, nothing happens.
package seed

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"geofence-tracker/backend/internal/activity"
	alarmsdb "geofence-tracker/backend/internal/alarms/db"
	"geofence-tracker/backend/internal/auth"
	authdb "geofence-tracker/backend/internal/auth/db"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	geofencedb "geofence-tracker/backend/internal/geofence/db"
	"geofence-tracker/backend/internal/telemetry"
)

// Account is the demo login.
type Account struct {
	Email    string
	Password string
}

// entry is one back-dated activity log line.
type entry struct {
	at          time.Time
	action      string
	subjectType string
	subjectID   *uuid.UUID
	subjectName string
	detail      string
}

// Run seeds the demo farm unless the account already exists. now is the
// moment the seeded history leads up to.
func Run(ctx context.Context, pool *pgxpool.Pool, acc Account, now time.Time) error {
	users := authdb.New(pool)
	if _, err := users.GetUserByEmail(ctx, acc.Email); err == nil {
		log.Printf("seed: %s already exists, skipping", acc.Email)
		return nil
	} else if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	started := time.Now()
	hash, err := auth.HashPassword(acc.Password)
	if err != nil {
		return err
	}
	user, err := users.CreateUser(ctx, acc.Email, hash)
	if err != nil {
		return err
	}

	s := &seeder{pool: pool, userID: user.ID, now: now.UTC()}
	s.yesterday = s.now.Truncate(24 * time.Hour).Add(-24 * time.Hour)

	steps := []func(context.Context) error{
		s.createFields,
		s.createMachines,
		s.driveHistory,
		s.setStates,
		s.writeActivity,
	}
	for _, step := range steps {
		if err := step(ctx); err != nil {
			return fmt.Errorf("seed: %w", err)
		}
	}

	log.Printf("seed: demo farm ready for %s (%d positions in %s)",
		acc.Email, s.positions, time.Since(started).Round(time.Millisecond))
	return nil
}

type seeder struct {
	pool      *pgxpool.Pool
	userID    uuid.UUID
	now       time.Time
	yesterday time.Time // 00:00 UTC of the previous day

	fieldIDs   map[string]uuid.UUID
	machineIDs map[string]uuid.UUID
	positions  int
	log        []entry
	// driving marks machines whose simulation is already started, so
	// back-to-back sessions log a single start.
	driving map[uuid.UUID]bool
	lastAt  map[uuid.UUID]time.Time
}

func (s *seeder) record(at time.Time, action, subjectType string, id *uuid.UUID, name, detail string) {
	s.log = append(s.log, entry{at, action, subjectType, id, name, detail})
}

// morning is yesterday 06:00 UTC plus offset, when the farm was set up.
func (s *seeder) morning(offset time.Duration) time.Time {
	return s.yesterday.Add(6*time.Hour + offset)
}

func (s *seeder) createFields(ctx context.Context) error {
	q := geofencedb.New(s.pool)
	s.fieldIDs = map[string]uuid.UUID{}
	for i, f := range fields {
		ring := make([][2]float64, 0, len(f.corners)+1)
		for _, c := range f.corners {
			ring = append(ring, toLonLat(c))
		}
		ring = append(ring, ring[0])
		area, err := json.Marshal(map[string]any{"type": "Polygon", "coordinates": [][][2]float64{ring}})
		if err != nil {
			return err
		}

		g, err := q.CreateGeofence(ctx, s.userID, f.name, string(area))
		if err != nil {
			return fmt.Errorf("field %s: %w", f.name, err)
		}
		s.fieldIDs[f.name] = g.ID
		at := s.morning(time.Duration(i) * 3 * time.Minute)
		if err := backdateGeofence(ctx, s.pool, g.ID, at); err != nil {
			return err
		}
		s.record(at, activity.FieldAdded, activity.SubjectField, &g.ID, g.Name, "")

		if f.speedLimitKmh != nil || f.maxStayMinutes != nil {
			if _, err := q.SetGeofenceRules(ctx, g.ID, s.userID, f.speedLimitKmh, f.maxStayMinutes); err != nil {
				return fmt.Errorf("rules of %s: %w", f.name, err)
			}
			s.record(at.Add(time.Minute), activity.FieldRulesChanged, activity.SubjectField, &g.ID, g.Name,
				describeRules(f.speedLimitKmh, f.maxStayMinutes))
		}
	}
	return nil
}

// describeRules matches the detail the fields API writes to the log.
func describeRules(speed *float64, stay *int32) string {
	switch {
	case speed != nil && stay != nil:
		return fmt.Sprintf("speed limit %g km/h, max stay %d min", *speed, *stay)
	case speed != nil:
		return fmt.Sprintf("speed limit %g km/h", *speed)
	default:
		return fmt.Sprintf("max stay %d min", *stay)
	}
}

func (s *seeder) createMachines(ctx context.Context) error {
	q := devicesdb.New(s.pool)
	s.machineIDs = map[string]uuid.UUID{}
	for i, m := range machines {
		d, err := q.CreateDevice(ctx, s.userID, m.name)
		if err != nil {
			return fmt.Errorf("machine %s: %w", m.name, err)
		}
		details := devicesdb.DeviceDetails{Name: m.name, Kind: m.kind, WorkingWidthM: m.workingWidthM, SimSpeedKmh: m.simSpeedKmh}
		if _, err := q.UpdateDeviceDetails(ctx, d.ID, s.userID, details); err != nil {
			return fmt.Errorf("details of %s: %w", m.name, err)
		}
		s.machineIDs[m.name] = d.ID
		at := s.morning(20*time.Minute + time.Duration(i)*2*time.Minute)
		if err := backdateDevice(ctx, s.pool, d.ID, at); err != nil {
			return err
		}
		s.record(at, activity.MachineAdded, activity.SubjectMachine, &d.ID, m.name, "")

		if m.route == nil {
			continue
		}
		if _, err := q.SetDeviceRoute(ctx, d.ID, s.userID, lineString(m.route)); err != nil {
			return fmt.Errorf("route of %s: %w", m.name, err)
		}
		s.record(at.Add(time.Minute), activity.RouteSet, activity.SubjectMachine, &d.ID, m.name, "")
	}

	return nil
}

func lineString(route []xy) string {
	coords := make([][2]float64, len(route))
	for i, p := range route {
		coords[i] = toLonLat(p)
	}
	b, _ := json.Marshal(map[string]any{"type": "LineString", "coordinates": coords})
	return string(b)
}

// driveHistory replays every machine's sessions through the telemetry
// pipeline, oldest first.
func (s *seeder) driveHistory(ctx context.Context) error {
	s.driving = map[uuid.UUID]bool{}
	s.lastAt = map[uuid.UUID]time.Time{}
	for _, m := range machines {
		id := s.machineIDs[m.name]
		for _, sess := range m.yesterday {
			if err := s.drive(ctx, m, id, sess, s.yesterday.Add(sess.from), s.yesterday.Add(sess.to)); err != nil {
				return err
			}
		}
		s.driving[id] = false // a new day starts with a new start
		for _, sess := range m.today {
			if err := s.drive(ctx, m, id, sess, s.now.Add(-sess.from), s.now.Add(-sess.to)); err != nil {
				return err
			}
		}
	}
	return nil
}

func (s *seeder) drive(ctx context.Context, m machine, id uuid.UUID, sess session, start, end time.Time) error {
	gaps := make([][2]time.Time, len(sess.gaps))
	for i, g := range sess.gaps {
		gaps[i] = [2]time.Time{start.Add(g[0]), start.Add(g[1])}
	}

	route := sess.route
	if route == nil {
		route = m.route
	}
	if !s.driving[id] {
		s.record(start.Add(-time.Minute), activity.SimulationStarted, activity.SubjectMachine, &id, m.name, "")
	}
	s.driving[id] = true
	for _, f := range drive(route, sess.speedKmh, start, end, fixStep, gaps...) {
		// Back-to-back sessions share their boundary moment; send it once.
		if !f.at.After(s.lastAt[id]) {
			continue
		}
		s.lastAt[id] = f.at
		p := toLonLat(f.p)
		if err := telemetry.Ingest(ctx, s.pool, id, p[1], p[0], f.at); err != nil {
			return fmt.Errorf("history of %s: %w", m.name, err)
		}
		s.positions++
	}

	// The live watcher only looks at the present, so an outage in the past
	// gets its alert here, at the moment the watcher would have raised it.
	for _, g := range gaps {
		if err := s.noSignal(ctx, id, g[0]); err != nil {
			return err
		}
	}
	return nil
}

// noSignal records a "no_signal" alert for a machine whose last position
// came before silentFrom, at the moment the live watcher would have.
func (s *seeder) noSignal(ctx context.Context, deviceID uuid.UUID, silentFrom time.Time) error {
	prev, err := lastFixBefore(ctx, s.pool, deviceID, silentFrom)
	if err != nil {
		return err
	}
	raisedAt := prev.At.Add(devicesdb.SignalTimeout + 5*time.Second)
	silentFor := raisedAt.Sub(prev.At).Seconds()
	_, err = alarmsdb.New(s.pool).CreateAlarm(ctx, alarmsdb.CreateAlarmParams{
		UserID:     s.userID,
		DeviceID:   deviceID,
		Kind:       alarmsdb.KindNoSignal,
		Value:      &silentFor,
		Lat:        prev.Lat,
		Lon:        prev.Lon,
		OccurredAt: raisedAt,
	})
	return err
}

// setStates leaves every machine in the state farm.go gives it.
func (s *seeder) setStates(ctx context.Context) error {
	q := devicesdb.New(s.pool)
	for _, m := range machines {
		id := s.machineIDs[m.name]
		switch m.state {
		case "stopped":
			if m.wentSilent {
				// The tracker fell silent after today's last position; the
				// watcher reported it, and later someone stopped the machine.
				lastSeen := s.now.Add(-m.today[len(m.today)-1].to)
				if err := s.noSignal(ctx, id, lastSeen.Add(time.Second)); err != nil {
					return err
				}
				s.record(lastSeen.Add(15*time.Minute), activity.SimulationStopped, activity.SubjectMachine, &id, m.name, "")
				continue
			}
			if m.yesterday != nil {
				s.record(s.yesterday.Add(m.yesterday[len(m.yesterday)-1].to).Add(time.Minute),
					activity.SimulationStopped, activity.SubjectMachine, &id, m.name, "")
			}
			continue // new machines start stopped
		case "paused":
			if _, err := q.SetDeviceSimStatus(ctx, id, s.userID, devicesdb.SimStatusPaused); err != nil {
				return err
			}
			s.record(s.now.Add(-m.today[len(m.today)-1].to), activity.SimulationPaused, activity.SubjectMachine, &id, m.name, "")
		case "running":
			if _, err := q.SetDeviceSimStatus(ctx, id, s.userID, devicesdb.SimStatusRunning); err != nil {
				return err
			}
		}
	}
	return nil
}

func (s *seeder) writeActivity(ctx context.Context) error {
	for _, e := range s.log {
		if err := insertActivityAt(ctx, s.pool, s.userID, e); err != nil {
			return err
		}
	}
	return nil
}
