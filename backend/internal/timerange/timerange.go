// Package timerange reads the "since" and "until" query parameters that
// every statistics endpoint takes. The browser sends its own local
// midnight as "since", so "today" means the user's day, not the server's.
package timerange

import (
	"errors"
	"net/http"
	"time"
)

// MaxRange keeps one request from scanning months of positions.
const MaxRange = 31 * 24 * time.Hour

// Range is a half-open time range [Since, Until).
type Range struct {
	Since time.Time `json:"since"`
	Until time.Time `json:"until"`
}

// Duration is the length of the range.
func (r Range) Duration() time.Duration { return r.Until.Sub(r.Since) }

// Parse reads ?since=&until= (RFC 3339 times). "until" defaults to now and
// "since" to the start of the UTC day of "until".
func Parse(r *http.Request, now time.Time) (Range, error) {
	rng := Range{Until: now.UTC()}
	var err error

	if raw := r.URL.Query().Get("until"); raw != "" {
		if rng.Until, err = time.Parse(time.RFC3339, raw); err != nil {
			return rng, errors.New(`"until" must be an RFC 3339 time, e.g. 2027-01-01T18:00:00Z`)
		}
	}

	y, m, d := rng.Until.UTC().Date()
	rng.Since = time.Date(y, m, d, 0, 0, 0, 0, time.UTC)
	if raw := r.URL.Query().Get("since"); raw != "" {
		if rng.Since, err = time.Parse(time.RFC3339, raw); err != nil {
			return rng, errors.New(`"since" must be an RFC 3339 time, e.g. 2027-01-01T00:00:00+01:00`)
		}
	}

	if !rng.Since.Before(rng.Until) {
		return rng, errors.New(`"since" must be before "until"`)
	}
	if rng.Duration() > MaxRange {
		return rng, errors.New("the time range can be at most 31 days")
	}
	return rng, nil
}
