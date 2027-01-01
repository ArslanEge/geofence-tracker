package server

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"geofence-tracker/backend/internal/activity"
	"geofence-tracker/backend/internal/alarms"
	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/devices"
	"geofence-tracker/backend/internal/fieldstats"
	"geofence-tracker/backend/internal/geofence"
	"geofence-tracker/backend/internal/history"
	"geofence-tracker/backend/internal/reports"
)

// Handlers groups every HTTP handler the router mounts.
type Handlers struct {
	Auth       *auth.Handler
	Devices    *devices.Handler
	Geofences  *geofence.Handler
	FieldStats *fieldstats.Handler
	Alarms     *alarms.Handler
	History    *history.Handler
	Reports    *reports.Handler
	Activity   *activity.Handler
	WebSocket  http.Handler
}

// NewRouter builds the backend's HTTP router with every route mounted.
// jwtSecret is needed here (not just inside the auth handler) because it
// also configures auth.Middleware, which protects most routes.
func NewRouter(h Handlers, jwtSecret string) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	r.Get("/health", healthHandler)

	// The WebSocket authenticates with its first message (see
	// internal/realtime), so it sits outside the Bearer-token group below.
	r.Method(http.MethodGet, "/ws", h.WebSocket)

	r.Route("/auth", func(r chi.Router) {
		r.Post("/register", h.Auth.Register)
		r.Post("/login", h.Auth.Login)
	})

	// Everything below requires a valid "Authorization: Bearer <token>" header.
	r.Group(func(r chi.Router) {
		r.Use(auth.Middleware(jwtSecret))

		r.Route("/devices", func(r chi.Router) {
			r.Post("/", h.Devices.Create)
			r.Get("/", h.Devices.List)
			r.Get("/{id}", h.Devices.Get)
			r.Patch("/{id}", h.Devices.Update)
			r.Delete("/{id}", h.Devices.Delete)
			r.Put("/{id}/route", h.Devices.SetRoute)
			r.Post("/{id}/simulation", h.Devices.Simulation)
			r.Get("/{id}/history", h.History.Get)
		})

		r.Route("/geofences", func(r chi.Router) {
			r.Post("/", h.Geofences.Create)
			r.Get("/", h.Geofences.List)
			// Registered before /{id} so "coverage" isn't read as an id.
			r.Get("/coverage", h.FieldStats.AllCoverage)
			r.Get("/{id}", h.Geofences.Get)
			r.Delete("/{id}", h.Geofences.Delete)
			r.Put("/{id}/rules", h.Geofences.SetRules)
			r.Get("/{id}/coverage", h.FieldStats.Coverage)
			r.Get("/{id}/activity", h.FieldStats.Activity)
		})

		r.Route("/alarms", func(r chi.Router) {
			r.Get("/", h.Alarms.List)
			r.Post("/review", h.Alarms.ReviewAll)
			r.Post("/{id}/review", h.Alarms.Review)
		})

		r.Get("/timeline", h.FieldStats.Timeline)
		r.Get("/dashboard", h.Reports.Dashboard)
		r.Get("/reports/daily", h.Reports.Daily)
		r.Get("/activity", h.Activity.List)
	})

	return r
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}
