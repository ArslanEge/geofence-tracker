package server

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"geofence-tracker/backend/internal/auth"
	"geofence-tracker/backend/internal/devices"
	"geofence-tracker/backend/internal/geofence"
)

// NewRouter builds the backend's HTTP router with every route mounted.
// jwtSecret is needed here (not just inside authHandler) because it also
// configures auth.Middleware, which protects the devices/geofences routes.
func NewRouter(authHandler *auth.Handler, devicesHandler *devices.Handler, geofenceHandler *geofence.Handler, wsHandler http.Handler, jwtSecret string) http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)

	r.Get("/health", healthHandler)

	// The WebSocket authenticates with its first message (see
	// internal/realtime), so it sits outside the Bearer-token group below.
	r.Method(http.MethodGet, "/ws", wsHandler)

	r.Route("/auth", func(r chi.Router) {
		r.Post("/register", authHandler.Register)
		r.Post("/login", authHandler.Login)
	})

	// Everything below requires a valid "Authorization: Bearer <token>" header.
	r.Group(func(r chi.Router) {
		r.Use(auth.Middleware(jwtSecret))

		r.Route("/devices", func(r chi.Router) {
			r.Post("/", devicesHandler.Create)
			r.Get("/", devicesHandler.List)
			r.Get("/{id}", devicesHandler.Get)
			r.Delete("/{id}", devicesHandler.Delete)
			r.Put("/{id}/route", devicesHandler.SetRoute)
			r.Post("/{id}/simulation", devicesHandler.Simulation)
		})

		r.Route("/geofences", func(r chi.Router) {
			r.Post("/", geofenceHandler.Create)
			r.Get("/", geofenceHandler.List)
			r.Get("/{id}", geofenceHandler.Get)
			r.Delete("/{id}", geofenceHandler.Delete)
		})
	})

	return r
}

func healthHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Write([]byte(`{"status":"ok"}`))
}
