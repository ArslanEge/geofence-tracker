package timerange

import (
	"net/http/httptest"
	"testing"
	"time"
)

func TestParse(t *testing.T) {
	now := time.Date(2027, 1, 1, 15, 30, 0, 0, time.UTC)

	r, err := Parse(httptest.NewRequest("GET", "/x", nil), now)
	if err != nil {
		t.Fatal(err)
	}
	if want := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC); !r.Since.Equal(want) || !r.Until.Equal(now) {
		t.Errorf("defaults: got %v to %v, want start of the day to now", r.Since, r.Until)
	}

	// Berlin's midnight, as the browser would send it.
	r, err = Parse(httptest.NewRequest("GET", "/x?since=2027-01-01T00:00:00%2B01:00", nil), now)
	if err != nil {
		t.Fatal(err)
	}
	if want := time.Date(2026, 12, 31, 23, 0, 0, 0, time.UTC); !r.Since.Equal(want) {
		t.Errorf("since with an offset: got %v, want %v", r.Since.UTC(), want)
	}

	bad := []string{
		"/x?since=yesterday",
		"/x?since=2027-01-02T00:00:00Z",
		"/x?since=2026-11-01T00:00:00Z",
	}
	for _, url := range bad {
		if _, err := Parse(httptest.NewRequest("GET", url, nil), now); err == nil {
			t.Errorf("%s: want an error", url)
		}
	}
}
