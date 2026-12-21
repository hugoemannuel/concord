package serverstats

import (
	"testing"
	"time"
)

func date(s string) time.Time {
	t, err := time.Parse(time.DateOnly, s)
	if err != nil {
		panic(err)
	}
	return t
}

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestDiaViraNaMeiaNoiteDeBrasilia(t *testing.T) {
	tests := []struct {
		name, now, day, closable string
	}{
		{"fim da noite em Brasília já é outro dia em UTC", "2026-12-22T02:59:59Z", "2026-12-21", "2026-12-20"},
		{"virou, mas ainda na folga", "2026-12-22T00:04:59-03:00", "2026-12-22", "2026-12-20"},
		{"depois da folga fecha ontem", "2026-12-22T00:05:00-03:00", "2026-12-22", "2026-12-21"},
		{"virada do ano", "2027-01-01T12:00:00-03:00", "2027-01-01", "2026-12-31"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := dayOf(at(tt.now)); !got.Equal(date(tt.day)) {
				t.Errorf("dayOf = %s, quer %s", got.Format(time.DateOnly), tt.day)
			}
			if got := lastClosable(at(tt.now)); !got.Equal(date(tt.closable)) {
				t.Errorf("lastClosable = %s, quer %s", got.Format(time.DateOnly), tt.closable)
			}
		})
	}
}

func TestBoundsVaiDeMeiaNoiteAMeiaNoite(t *testing.T) {
	start, end := bounds(date("2026-12-31"))
	if !start.Equal(at("2026-12-31T00:00:00-03:00")) || !end.Equal(at("2027-01-01T00:00:00-03:00")) {
		t.Errorf("bounds = %s a %s", start, end)
	}
}
