package config

import (
	"fmt"
	"os"
)

// Config holds everything the backend reads from its environment at startup.
type Config struct {
	DatabaseURL string
	JWTSecret   string
	Addr        string
}

// Load reads and validates the required environment variables.
func Load() (Config, error) {
	cfg := Config{
		DatabaseURL: os.Getenv("DATABASE_URL"),
		JWTSecret:   os.Getenv("JWT_SECRET"),
		Addr:        ":8080",
	}

	if cfg.DatabaseURL == "" {
		return cfg, fmt.Errorf("DATABASE_URL environment variable is required")
	}
	if cfg.JWTSecret == "" {
		return cfg, fmt.Errorf("JWT_SECRET environment variable is required")
	}

	return cfg, nil
}
