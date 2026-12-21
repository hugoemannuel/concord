package agegate

import (
	"testing"
	"time"
)

func date(y, m, d int) Record {
	return Record{BirthDay: &d, BirthMonth: &m, BirthYear: &y}
}

func (r Record) confirmed() Record {
	at := time.Date(2026, 1, 1, 0, 0, 0, 0, location)
	r.ConfirmedAt = &at
	return r
}

func (r Record) held(until time.Time) Record {
	r.HoldUntil = &until
	return r
}

func TestStateEAllowedFrom(t *testing.T) {
	now := time.Date(2026, 12, 21, 12, 0, 0, 0, location)
	tests := []struct {
		name    string
		rec     Record
		want    Status
		allowed bool
	}{
		{"sem data, sem confirmar", Record{}, StatusNone, false},
		{"sem data, confirmou", Record{}.confirmed(), StatusConfirmed, true},
		{"adulto, confirmou", date(2000, 5, 10).confirmed(), StatusConfirmed, true},
		{"adulto, não confirmou", date(2000, 5, 10), StatusNone, false},
		{"menor, mesmo confirmando", date(2010, 5, 10).confirmed(), StatusUnderage, false},
		{"faz 18 amanhã", date(2008, 12, 22).confirmed(), StatusUnderage, false},
		{"fez 18 hoje", date(2008, 12, 21).confirmed(), StatusConfirmed, true},
		{"trocou a data de menor há pouco", date(2000, 1, 1).confirmed().held(now.Add(time.Hour)), StatusWaiting, false},
		{"apagou a data de menor há pouco", Record{}.confirmed().held(now.Add(time.Hour)), StatusWaiting, false},
		{"carência já passou", Record{}.confirmed().held(now.Add(-time.Hour)), StatusConfirmed, true},
		{"menor com carência velha", date(2010, 1, 1).confirmed().held(now.Add(-time.Hour)), StatusUnderage, false},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := tt.rec.State(now); got.Status != tt.want || (got.AvailableAt != nil) != (tt.want == StatusWaiting) {
				t.Errorf("State = %+v, quero %s", got, tt.want)
			}
			from, ok := tt.rec.AllowedFrom()
			if allowed := ok && !from.After(now); allowed != tt.allowed {
				t.Errorf("entra = %v (from %v, ok %v), quero %v", allowed, from, ok, tt.allowed)
			}
		})
	}
}

func TestNascidoEmAnoBissexto(t *testing.T) {
	rec := date(2008, 2, 29).confirmed()
	if got := rec.State(time.Date(2026, 2, 28, 23, 59, 0, 0, location)); got.Status != StatusUnderage {
		t.Fatalf("28/02: %s", got.Status)
	}
	if got := rec.State(time.Date(2026, 3, 1, 0, 0, 0, 0, location)); got.Status != StatusConfirmed {
		t.Fatalf("1º/03: %s", got.Status)
	}
}
