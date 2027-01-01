package geofence

import "testing"

func TestRulesValidate(t *testing.T) {
	f := func(v float64) *float64 { return &v }
	i := func(v int32) *int32 { return &v }

	ok := []rulesRequest{
		{},
		{SpeedLimitKmh: f(20)},
		{MaxStayMinutes: i(45)},
		{SpeedLimitKmh: f(12.5), MaxStayMinutes: i(90)},
	}
	for _, r := range ok {
		if err := r.validate(); err != nil {
			t.Errorf("%+v: unexpected error %v", r, err)
		}
	}

	bad := []rulesRequest{
		{SpeedLimitKmh: f(0)},
		{SpeedLimitKmh: f(-5)},
		{SpeedLimitKmh: f(1000)},
		{MaxStayMinutes: i(0)},
		{MaxStayMinutes: i(7*24*60 + 1)},
	}
	for _, r := range bad {
		if err := r.validate(); err == nil {
			t.Errorf("%+v: want an error", r)
		}
	}

	if got := (rulesRequest{SpeedLimitKmh: f(20), MaxStayMinutes: i(30)}).describe(); got != "speed limit 20 km/h, max stay 30 min" {
		t.Errorf("describe: got %q", got)
	}
}
