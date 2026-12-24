package retrospectiva

import (
	"testing"
	"time"
)

func at(s string) time.Time {
	t, err := time.Parse(time.RFC3339, s)
	if err != nil {
		panic(err)
	}
	return t
}

func TestJanelaDeExibicao(t *testing.T) {
	for _, tc := range []struct {
		name          string
		now           string
		team          bool
		open, preview bool
	}{
		{"véspera, pessoa comum", "2026-12-27T23:59:59-03:00", false, false, false},
		{"véspera, time", "2026-12-27T23:59:59-03:00", true, true, true},
		{"abre à meia-noite de Brasília", "2026-12-28T03:00:00Z", false, true, false},
		{"aberta, o time vê como todo mundo", "2026-12-30T12:00:00-03:00", true, true, false},
		{"último minuto", "2027-01-15T23:59:59-03:00", false, true, false},
		{"fechou", "2027-01-16T00:00:00-03:00", false, false, false},
		{"fechou para o time também", "2027-01-16T00:00:00-03:00", true, false, false},
	} {
		t.Run(tc.name, func(t *testing.T) {
			got := windowAt(at(tc.now), tc.team)
			want := Window{Open: tc.open, Year: 2026, Preview: tc.preview}
			if got != want {
				t.Errorf("janela = %+v, quer %+v", got, want)
			}
		})
	}
}

func TestPeriodoVaiAteAgoraOuAteOFimDoAno(t *testing.T) {
	dentro := at("2026-12-28T10:00:00-03:00")
	if p := periodAt(dentro); !p.From.Equal(at("2026-01-01T00:00:00-03:00")) || !p.To.Equal(dentro) {
		t.Errorf("no ano: %+v", p)
	}
	if p := periodAt(at("2027-01-10T10:00:00-03:00")); !p.To.Equal(at("2027-01-01T00:00:00-03:00")) {
		t.Errorf("depois do ano: até %v, quer a virada", p.To)
	}
}
