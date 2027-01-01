package reports

import (
	"encoding/json"
	"fmt"
	"log"
	"math"
	"net/http"
	"time"

	"github.com/google/uuid"

	"geofence-tracker/backend/internal/auth"
	devicesdb "geofence-tracker/backend/internal/devices/db"
	fieldstatsdb "geofence-tracker/backend/internal/fieldstats/db"
	"geofence-tracker/backend/internal/reports/db"
	"geofence-tracker/backend/internal/timerange"
)

// Handler serves GET /dashboard and GET /reports/daily.
type Handler struct {
	reports *db.Queries
	devices *devicesdb.Queries
	fields  *fieldstatsdb.Queries
	now     func() time.Time
}

func NewHandler(reports *db.Queries, devices *devicesdb.Queries, fields *fieldstatsdb.Queries) *Handler {
	return &Handler{reports: reports, devices: devices, fields: fields, now: time.Now}
}

func writeJSON(w http.ResponseWriter, status int, body interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(body)
}

func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, map[string]string{"error": message})
}

func (h *Handler) request(w http.ResponseWriter, r *http.Request) (uuid.UUID, timerange.Range, bool) {
	userID, ok := auth.UserIDFromContext(r.Context())
	if !ok {
		writeError(w, http.StatusUnauthorized, "unauthenticated")
		return uuid.Nil, timerange.Range{}, false
	}
	rng, err := timerange.Parse(r, h.now())
	if err != nil {
		writeError(w, http.StatusBadRequest, err.Error())
		return uuid.Nil, timerange.Range{}, false
	}
	return userID, rng, true
}

type dashboardResponse struct {
	timerange.Range
	Machines MachineSummary  `json:"machines"`
	Alerts   AlertSummary    `json:"alerts"`
	Distance DistanceSummary `json:"distance"`
	Fields   FieldSummary    `json:"fields"`
}

// Dashboard handles GET /dashboard?since=&until=: everything the dashboard
// shows, worked out in one request. The browser passes its local midnight
// as "since".
func (h *Handler) Dashboard(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	ctx := r.Context()
	fail := func(what string, err error) {
		log.Printf("reports: dashboard %s: %v", what, err)
		writeError(w, http.StatusInternalServerError, "could not build the dashboard")
	}

	devices, err := h.devices.ListDevicesByUser(ctx, userID)
	if err != nil {
		fail("devices", err)
		return
	}
	machines := summarizeMachines(devices)
	if machines.InAField, err = h.reports.MachinesInFields(ctx, userID); err != nil {
		fail("machines in fields", err)
		return
	}

	counts, err := h.reports.AlertCounts(ctx, userID, rng.Since, rng.Until)
	if err != nil {
		fail("alert counts", err)
		return
	}
	alerts := summarizeAlerts(counts, int(math.Ceil(rng.Duration().Hours())))
	previous := rng.Since.Add(-rng.Duration())
	if alerts.PreviousPeriod, err = h.reports.CountAlerts(ctx, userID, previous, rng.Since); err != nil {
		fail("previous alerts", err)
		return
	}
	if alerts.Unreviewed, err = h.reports.CountUnreviewed(ctx, userID); err != nil {
		fail("unreviewed alerts", err)
		return
	}

	stats, err := h.reports.MachineStats(ctx, userID, rng.Since, rng.Until, h.now())
	if err != nil {
		fail("machine stats", err)
		return
	}
	coverage, err := h.fields.FieldCoverage(ctx, fieldstatsdb.FieldCoverageParams{
		UserID: userID, Since: rng.Since, Until: rng.Until,
	})
	if err != nil {
		fail("coverage", err)
		return
	}

	writeJSON(w, http.StatusOK, dashboardResponse{
		Range:    rng,
		Machines: machines,
		Alerts:   alerts,
		Distance: summarizeDistance(stats),
		Fields:   summarizeFields(coverage),
	})
}

type reportResponse struct {
	timerange.Range
	Machines []ReportRow `json:"machines"`
}

// Daily handles GET /reports/daily?since=&until=&format=json|csv: one line
// per machine with its distance, moving time, speeds, time in fields and
// alerts. format=csv downloads it as a file.
func (h *Handler) Daily(w http.ResponseWriter, r *http.Request) {
	userID, rng, ok := h.request(w, r)
	if !ok {
		return
	}
	format := r.URL.Query().Get("format")
	if format != "" && format != "json" && format != "csv" {
		writeError(w, http.StatusBadRequest, `format must be "json" or "csv"`)
		return
	}

	stats, err := h.reports.MachineStats(r.Context(), userID, rng.Since, rng.Until, h.now())
	if err != nil {
		log.Printf("reports: daily report: %v", err)
		writeError(w, http.StatusInternalServerError, "could not build the report")
		return
	}
	rows := reportRows(stats)

	if format != "csv" {
		writeJSON(w, http.StatusOK, reportResponse{Range: rng, Machines: rows})
		return
	}

	name := fmt.Sprintf("geofence-report-%s.csv", rng.Since.Format("2006-01-02"))
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="%s"`, name))
	if err := WriteCSV(w, rows); err != nil {
		log.Printf("reports: writing CSV: %v", err)
	}
}
